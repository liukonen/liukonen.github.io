import { useState, useEffect } from 'preact/hooks'
import Breadcrumb from '../components/Breadcrumb'
import ArrowLeftIcon from '~icons/bi/arrow-left'

type StudyData = {
  title: string
  impact: string
  role: string
  tech: string
  content: string
  diagrams?: { title: string; src: string; animatedSrc?: string }[]
}

export default function CaseStudy({ id }: Readonly<{ id: string }>) {
  const [study, setStudy] = useState<StudyData | null>(null)

  useEffect(() => {
    fetch(`/case-studies/${id}.json`).then(r => r.json()).then(setStudy)
  }, [id])

  if (!study) return <p className="case-study-status" role="status">Loading case study…</p>

  return (
    <article className="case-study-view">
      <header className="study-header">
        <Breadcrumb path={`#/CASE_STUDIES/${id}`} />
        <h1>{study.title}</h1>
        <div className="study-impact">
          <span>Outcome</span>
          <p>{study.impact}</p>
        </div>
      </header>

      <aside className="tech-specs" aria-label="Case study leadership and infrastructure">
        <div className="spec"><strong>Leadership</strong><span>{study.role}</span></div>
        <div className="spec"><strong>Infrastructure</strong><span>{study.tech}</span></div>
      </aside>

      {study.diagrams && study.diagrams.length > 0 && (
        <section className="study-diagrams" aria-label="Architecture diagrams">
          {study.diagrams.map((diagram, index) => (
            <figure className="study-diagram" key={`${diagram.src}-${index}`}>
              <figcaption>{diagram.title}</figcaption>
              <button
                type="button"
                className="study-diagram-open"
                aria-label={`Expand ${diagram.title}`}
                onClick={() => globalThis.dispatchEvent(new CustomEvent('open-diagram', { detail: diagram.animatedSrc || diagram.src }))}
              >
                <img src={diagram.animatedSrc || diagram.src} alt={`${diagram.title} for ${study.title}`} loading="lazy" />
              </button>
            </figure>
          ))}
        </section>
      )}

      <section className="technical-body" dangerouslySetInnerHTML={{ __html: study.content }} />

      <footer className="study-footer">
        <a href={`#/TECH_SHOWCASE/${id}`} className="c-page-action">
          <ArrowLeftIcon aria-hidden="true" />
          View project summary
        </a>
      </footer>
    </article>
  )
}
