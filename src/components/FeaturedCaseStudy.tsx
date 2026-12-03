import MoreFooter from './MoreFooter'
import Tags from './Tags'
import showcaseData from '../data/showcase.json'

const featuredStudyId = 'SearchFacade'
const featuredStudySummary =
  'A single Angular contract routes each search request to the legacy or modern provider. Regional feature flags make rollout gradual, measurable, and reversible.'

export default function FeaturedCaseStudy() {
  const entry = Object.entries(showcaseData).find(([, item]) => item.id === featuredStudyId)
  if (!entry) return null

  const [title, study] = entry
  const diagram = study.diagrams?.[0]

  return (
    <section id="case-studies" className="home-featured-case-study" aria-labelledby="home-case-studies-title">
      <div className="home-section-heading">
        <h2 id="home-case-studies-title" className="home-section-title">Case Studies</h2>
        <span className="home-section-meta">Featured case study · 01</span>
      </div>
      <a href={`#/CASE_STUDIES/${study.id}`} className="home-featured-study-card">
        <div className="home-featured-study-copy">
          <p className="home-featured-study-role">{study.role}</p>
          <h3>{title}</h3>
          <p className="home-featured-study-summary">{featuredStudySummary}</p>
          <Tags tags={study.tags.slice(0, 4)} concepts={study.concepts} />
          <div className="home-featured-study-outcome">
            <span>Outcome</span>
            <p>{study.impact}</p>
          </div>
        </div>
        {diagram && (
          <figure className="home-featured-study-diagram">
            <picture>
              <source media="(prefers-reduced-motion: reduce)" srcSet={diagram.src} />
              <img
                src={diagram.animatedSrc || diagram.src}
                alt={diagram.title}
                loading="lazy"
              />
            </picture>
            <figcaption>{diagram.title}</figcaption>
          </figure>
        )}
      </a>
      <MoreFooter path="#/CASE_STUDIES" label="View more case studies" />
    </section>
  )
}
