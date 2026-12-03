import FooterCounter from '../components/FooterCounter'
import portfolioData from '../data/portfolio.json'
import Header from '../components/Header'
import Breadcrumb from '../components/Breadcrumb'
import ResponsiveImage from '../components/ResponsiveImage'

function TopicGroup({ label, values }: Readonly<{ label: string; values?: string[] }>) {
  if (!values?.length) return null

  const topicClass = label === "Technology"
    ? "c-page-case-study-topic-list--technology"
    : "c-page-case-study-topic-list--concepts"

  return (
    <div className="c-page-case-study-taxonomy-row">
      <span className="c-page-case-study-taxonomy-label">{label}</span>
      <ul className={`c-page-case-study-topic-list ${topicClass}`}>
        {values.map(value => <li key={value}>{value}</li>)}
      </ul>
    </div>
  )
}

export default function OpenSourceProjects() {
  // Extracting all lab projects from the JSON object
  const labEntries = Object.entries(portfolioData.labs)

  return (
    <div>
      <Breadcrumb path="#/OPEN_SOURCE_PROJECTS" />
      <Header 
        title="Open Source Projects" 
        subtitle="A collection of specialized utilities, hardware monitors, and architectural experiments." 
      />
      <section className="c-page-card-list c-open-source-project-list l-showcase-grid">
        {labEntries.map(([id, project]) => (
          <a
            key={id}
            href={`#/OPEN_SOURCE_PROJECTS/${id}`}
            className="c-page-card c-page-case-study-card c-open-source-project-card"
          >
            {project.image && (
              <figure className="c-page-case-study-diagram">
                <ResponsiveImage
                  src={`/archive/share/${project.image}`}
                  alt={`${project.title} preview`}
                  preset="card"
                  sizes="(max-width: 760px) 100vw, 40vw"
                />
              </figure>
            )}
            <div className="c-page-case-study-copy">
              <span className="f-meta-xs">// {id.toUpperCase()}</span>
              <h2 className="c-page-case-study-title">{project.title}</h2>
              <p className="c-open-source-project-description">{project.description}</p>
              <div className="c-page-case-study-taxonomy">
                <TopicGroup label="Technology" values={project.tech.slice(0, 5)} />
                <TopicGroup label="Ideas" values={'concepts' in project ? project.concepts?.slice(0, 4) : undefined} />
              </div>
            </div>
          </a>
        ))}
      </section>

    <FooterCounter count={labEntries.length} />

    </div>
  )
}
