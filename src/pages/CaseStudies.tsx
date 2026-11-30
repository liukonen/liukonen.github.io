import showcaseData from  '../data/showcase.json'
import Header from '../components/Header'
import FooterCounter from '../components/FooterCounter'
import Breadcrumb from '../components/Breadcrumb'

export default function Showcase() {
  return (
  <section className="case-studies-page">
    <Breadcrumb path="#/CASE_STUDIES" />
    <Header title='Case Studies' subtitle="Larger projects I architected, managed, and led" />
    <div className="c-page-card-list">
    {Object.entries(showcaseData).filter(([, item]) => item.hasCaseStudy).map(([title, item]) => (
      <a key={item.id} href={`#/CASE_STUDIES/${item.id}`} className="c-page-card c-page-case-study-card">
        {item.diagrams?.[0] && (
          <figure className="c-page-case-study-diagram">
            <picture>
              <source media="(prefers-reduced-motion: reduce)" srcSet={item.diagrams[0].src} />
              <img
                src={item.diagrams[0].animatedSrc || item.diagrams[0].src}
                alt={item.diagrams[0].title}
                loading="lazy"
              />
            </picture>
            <figcaption>{item.diagrams[0].title}</figcaption>
          </figure>
        )}
        <div className="c-page-case-study-copy">
          <h2 className="c-page-case-study-title">{title}</h2>
          <p className="c-page-case-study-role">{item.role}</p>
          <div className="c-page-case-study-taxonomy">
            <div className="c-page-case-study-taxonomy-row">
              <span className="c-page-case-study-taxonomy-label">Technology</span>
              <ul className="c-page-case-study-topic-list c-page-case-study-topic-list--technology">
                {item.tags.map(tag => <li key={tag}>{tag}</li>)}
              </ul>
            </div>
            {item.concepts.length > 0 && (
              <div className="c-page-case-study-taxonomy-row">
                <span className="c-page-case-study-taxonomy-label">Architecture</span>
                <ul className="c-page-case-study-topic-list c-page-case-study-topic-list--concepts">
                  {item.concepts.map(concept => <li key={concept}>{concept}</li>)}
                </ul>
              </div>
            )}
          </div>
          <div className="c-page-showcase-outcome">
            <span>Production outcome</span>
            <p>{item.impact}</p>
          </div>
        </div>
      </a>
    
    ))}
    </div>
        <FooterCounter count={Object.entries(showcaseData).filter(([, item]) => item.hasCaseStudy).length} />
  </section>
  )
}
