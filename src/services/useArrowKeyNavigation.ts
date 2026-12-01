import { useEffect } from 'preact/hooks'

export default function useArrowKeyNavigation(selector: string, enabled = true) {
  useEffect(() => {
    if (!enabled) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return
      const direction = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1
        : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1
          : 0
      if (!direction) return

      const targets = [...document.querySelectorAll<HTMLElement>(selector)].filter(target =>
        target.getClientRects().length > 0 && getComputedStyle(target).visibility !== 'hidden'
      )
      if (targets.length === 0) return

      const currentIndex = targets.indexOf(document.activeElement as HTMLElement)
      if (currentIndex < 0) {
        if (event.target instanceof Element && event.target.closest('a, button, input, textarea, select, [contenteditable="true"]')) return
        event.preventDefault()
        const breadcrumbIndex = targets.findIndex(target => target.closest('.c-breadcrumb'))
        const firstContentIndex = targets.findIndex(target => !target.closest('.c-breadcrumb'))
        const initialIndex = direction < 0 && breadcrumbIndex >= 0
          ? breadcrumbIndex
          : firstContentIndex >= 0 ? firstContentIndex : 0
        targets[initialIndex]?.focus()
        return
      }

      const nextIndex = currentIndex + direction
      if (nextIndex < 0 || nextIndex >= targets.length) return
      event.preventDefault()
      targets[nextIndex]?.focus()
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [selector, enabled])
}
