import { useState, useEffect, useRef } from 'preact/hooks'
import { lazy, Suspense } from 'preact/compat'
import Sidebar from './components/Sidebar'
import { Navigation } from './components/NavBar'
import isMobile from './services/isMobile'
import UptimeModal from './components/UptimeModal'
import {ImageModal} from './components/ImageModal'
import { parseRoute } from './routes'
import useArrowKeyNavigation from './services/useArrowKeyNavigation'

type ScrollPosition = Readonly<{ mainTop: number; windowTop: number }>
type ScrollHistoryEntry = Readonly<{ id: string; position: ScrollPosition }>

const scrollHistoryKey = '__liukonenScroll'

function createScrollEntryId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function readScrollEntry(): ScrollHistoryEntry | null {
  const state = history.state
  if (!state || typeof state !== 'object') return null

  const entry = (state as Record<string, unknown>)[scrollHistoryKey] as ScrollHistoryEntry | undefined
  return entry?.id && entry.position ? entry : null
}

function writeScrollEntry(entry: ScrollHistoryEntry) {
  const state = history.state && typeof history.state === 'object'
    ? history.state as Record<string, unknown>
    : {}

  history.replaceState({ ...state, [scrollHistoryKey]: entry }, '')
}

function restoreScrollPosition(main: HTMLElement, position: ScrollPosition) {
  let active = true
  let timeout = 0
  let mutationObserver: MutationObserver | undefined
  let resizeObserver: ResizeObserver | undefined

  const cleanup = () => {
    if (!active) return
    active = false
    window.clearTimeout(timeout)
    mutationObserver?.disconnect()
    resizeObserver?.disconnect()
    window.removeEventListener('wheel', cancelRestoreOnInput)
    window.removeEventListener('touchstart', cancelRestoreOnInput)
    window.removeEventListener('pointerdown', cancelRestoreOnInput)
    window.removeEventListener('keydown', cancelRestoreOnInput)
  }

  const cancelRestoreOnInput = () => cleanup()

  const apply = (force = false) => {
    if (!active) return true

    const mainMax = Math.max(0, main.scrollHeight - main.clientHeight)
    const windowMax = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
    const isReachable = position.mainTop <= mainMax && position.windowTop <= windowMax

    main.scrollTo({ top: Math.min(position.mainTop, mainMax), behavior: 'instant' })
    window.scrollTo({ top: Math.min(position.windowTop, windowMax), behavior: 'instant' })

    return force || isReachable
  }

  const attemptRestore = () => {
    if (apply()) cleanup()
  }

  if (apply()) {
    cleanup()
    return cleanup
  }

  mutationObserver = new MutationObserver(attemptRestore)
  mutationObserver.observe(main, { childList: true, subtree: true })
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(attemptRestore)
    resizeObserver.observe(main)
    if (main.firstElementChild) resizeObserver.observe(main.firstElementChild)
  }
  window.addEventListener('wheel', cancelRestoreOnInput, { passive: true })
  window.addEventListener('touchstart', cancelRestoreOnInput, { passive: true })
  window.addEventListener('pointerdown', cancelRestoreOnInput, { passive: true })
  window.addEventListener('keydown', cancelRestoreOnInput)
  timeout = window.setTimeout(() => {
    apply(true)
    cleanup()
  }, 10000)

  return cleanup
}

const Home = lazy(() => import('./pages/Home'))
const OpenSourceProjects = lazy(() => import('./pages/OpenSourceProjects'))
const LabDetail = lazy(() => import('./pages/LabDetail'))
const Archive = lazy(() => import('./pages/Archive'))
const EraDetail = lazy(() => import('./pages/EraDetail'))
const Era = lazy(() => import('./pages/Era'))
const Articles = lazy(() => import('./pages/Articles'))
const WriteupDetail = lazy(() => import('./pages/WriteupDetail'))
const Showcase = lazy(() => import('./pages/showcase'))
const CaseStudies = lazy(() => import('./pages/CaseStudies'))
const ShowcaseDetail = lazy(() => import('./pages/ShowcaseDetail'))
const CaseStudy = lazy(() => import('./pages/case-study'))


export default function App() {
  const [route, setRoute] = useState(location.hash || '#/')
  const [modalSrc, setModalSrc] = useState<string | null>(null)
  const mainRef = useRef<HTMLElement | null>(null)
  const routeRef = useRef(route)
  const activeScrollEntryId = useRef<string | null>(null)
  const scrollPositions = useRef(new Map<string, ScrollPosition>())
  const pendingScrollRestore = useRef<ScrollPosition | null>(null)
  const activeRestoreCleanup = useRef<(() => void) | null>(null)
  const { path, param } = parseRoute(route)
  const isContactRoute = path === 'CONTACT' && !param
  useArrowKeyNavigation(
    'main.l-scroll-y a[href], main.l-scroll-y button:not([disabled]), main.l-scroll-y input:not([type="hidden"]):not([disabled]), main.l-scroll-y textarea:not([disabled]), main.l-scroll-y select:not([disabled])',
    !param
  )

  const routes = {
    '/': Home,
    '/OPEN_SOURCE_PROJECTS': OpenSourceProjects,
    '/TECH_SHOWCASE': Showcase,
    '/ARCHIVE': Archive,
    '/ERA': Era,
    '/ARTICLES': Articles,
    '/CASE_STUDIES': CaseStudies,
   }

   const matchDynamic = (path: string, param: string | null) => {
    if (path === 'OPEN_SOURCE_PROJECTS' && param) return <LabDetail id={param} />
    if (path === 'ERA' && param) return <EraDetail id={param} />
    if (path === 'CASE_STUDIES' && param) return <CaseStudy id={param} />
    if (path === 'ARTICLES' && param) return <WriteupDetail id={param} />
    if (path === 'TECH_SHOWCASE' && param) {
      return <ShowcaseDetail id={param} /> 
    }
    return null
   }

   
   const renderContent = () => {
    if (isContactRoute) return <Home contactHash={route} />
    const dynamic = matchDynamic(path, param)
    if (dynamic) return dynamic
    const Page = routes[`/${path}` as keyof typeof routes] || Home
    return <Page />


   }
  // const handleContentClick = (e: MouseEvent) => {
  //   const target = e.target as HTMLElement
    
  //   // Only target images that specifically have the Architecture Diagram alt text
  //   const mediaTarget = target.closest('img[alt="Architecture Diagram"]')
    
  //   if (mediaTarget) {
  //     const src = mediaTarget.getAttribute('src')
  //     if (src) {
  //       setModalSrc(src)
  //     }
  //   }
  // }
  useEffect(() => {
    const handleDiagramOpen = (e: CustomEvent) => {
      if (e.detail) setModalSrc(e.detail)
    }

    globalThis.addEventListener('open-diagram', handleDiagramOpen as EventListener)
    
    return () => {
      globalThis.removeEventListener('open-diagram', handleDiagramOpen as EventListener)
    }
  }, [])
  useEffect(() => {
    const savedHistoryScrollRestoration = history.scrollRestoration
    history.scrollRestoration = 'manual'
    let persistTimer = 0

    const initialEntry = readScrollEntry() ?? {
      id: createScrollEntryId(),
      position: { mainTop: 0, windowTop: 0 }
    }
    activeScrollEntryId.current = initialEntry.id
    scrollPositions.current.set(initialEntry.id, initialEntry.position)
    if (!readScrollEntry()) writeScrollEntry(initialEntry)
    pendingScrollRestore.current = initialEntry.position

    const saveCurrentPosition = () => {
      const id = activeScrollEntryId.current
      if (!id) return

      const position = {
        mainTop: mainRef.current?.scrollTop ?? 0,
        windowTop: window.scrollY
      }
      scrollPositions.current.set(id, position)

      if (persistTimer) return
      persistTimer = window.setTimeout(() => {
        persistTimer = 0
        const latestPosition = scrollPositions.current.get(id)
        if (activeScrollEntryId.current === id && latestPosition && readScrollEntry()?.id === id) {
          writeScrollEntry({ id, position: latestPosition })
        }
      }, 100)
    }

    const handleHash = () => {
      const newRoute = location.hash || '#/'
      if (newRoute === routeRef.current) return

      saveCurrentPosition()
      const next = parseRoute(newRoute)
      const isContactRoute = next.path === 'CONTACT' && !next.param

      if (!isContactRoute) {
        const top: ScrollToOptions = { top: 0, behavior: 'instant' }
        window.scrollTo(top)
        mainRef.current?.scrollTo(top)
      }

      const newEntry = {
        id: createScrollEntryId(),
        position: { mainTop: 0, windowTop: 0 }
      }
      activeScrollEntryId.current = newEntry.id
      scrollPositions.current.set(newEntry.id, newEntry.position)
      writeScrollEntry(newEntry)
      pendingScrollRestore.current = null
      routeRef.current = newRoute
      setRoute(newRoute)
    }

    const handlePopState = () => {
      const newRoute = location.hash || '#/'
      const previousRoute = routeRef.current
      let entry = readScrollEntry()

      if (!entry) {
        entry = { id: createScrollEntryId(), position: { mainTop: 0, windowTop: 0 } }
        writeScrollEntry(entry)
      }

      const position = scrollPositions.current.get(entry.id) ?? entry.position
      activeScrollEntryId.current = entry.id
      scrollPositions.current.set(entry.id, position)
      pendingScrollRestore.current = position
      routeRef.current = newRoute
      setRoute(newRoute)

      if (previousRoute === newRoute && mainRef.current) {
        activeRestoreCleanup.current?.()
        pendingScrollRestore.current = null
        activeRestoreCleanup.current = restoreScrollPosition(mainRef.current, position)
      }
    }

    document.addEventListener('scroll', saveCurrentPosition, { capture: true, passive: true })
    window.addEventListener('scroll', saveCurrentPosition, { passive: true })
    addEventListener('hashchange', handleHash)
    addEventListener('popstate', handlePopState)

    return () => {
      document.removeEventListener('scroll', saveCurrentPosition, true)
      window.removeEventListener('scroll', saveCurrentPosition)
      removeEventListener('hashchange', handleHash)
      removeEventListener('popstate', handlePopState)
      window.clearTimeout(persistTimer)
      activeRestoreCleanup.current?.()
      history.scrollRestoration = savedHistoryScrollRestoration
    }
  }, [])

  useEffect(() => {
    const main = mainRef.current
    const position = pendingScrollRestore.current
    if (!main || !position) return

    pendingScrollRestore.current = null
    activeRestoreCleanup.current?.()
    activeRestoreCleanup.current = restoreScrollPosition(main, position)

    return () => activeRestoreCleanup.current?.()
  }, [route])

  const isMobileDevice = isMobile()

  return (
    <div className="l-shell">
      {isMobileDevice  && <Navigation />}
      
      <Sidebar currentRoute={route} />
      <main ref={mainRef} className={`l-scroll-y${path === '' || isContactRoute ? ' l-scroll-home' : ''}`} key={isContactRoute ? '#/' : route}>
        <Suspense fallback={null}>
        {renderContent()}
        </Suspense>
        <UptimeModal />
        <ImageModal src={modalSrc} onClose={() => setModalSrc(null)} />
      </main>
    </div>
  )
}
