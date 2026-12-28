import MoreFooter from "./MoreFooter"
import BoxArrowUpRightIcon from "~icons/bi/box-arrow-up-right"
import MSIcon from "~icons/bi/microsoft"
import Tags from "./Tags"
import ResponsiveImage from "./ResponsiveImage"

type Project = Readonly<{
  title: string
  description: string
  image?: string
  tech: string[]
  concepts?: string[]
  buttons?: { type: string; url: string }[]
}>

const BUTTONS = {
  website: { label: "Try it", Icon: BoxArrowUpRightIcon },
  site: { label: "Visit Site", Icon: BoxArrowUpRightIcon },
} as const




export default function OpenSourceSection({ repos }: Readonly<{ repos: Record<string, Project> }>) {
  return (
    <section id="featured-labs" className="l-showcase-grid">
      <div className="home-section-heading">
        <h2 className="home-section-title">Open Source Projects</h2>
        <a href="https://github.com/liukonen" target="_blank" rel="noopener noreferrer">github.com/liukonen ↗</a>
      </div>
      <p>Utilities, legacy tools, and experiments focused on local-first execution, minimal dependencies, and systems craft.</p>
      <div className="home-open-source-grid">
        {Object.entries(repos).slice(0, 5).map(([id, project]) => (
          <article
            className={`card home-open-source-card${project.buttons?.some(button => button.type.toLowerCase() === 'website') ? ' home-open-source-card--try' : ''}`}
            key={id}
          >
            <a href={`#/OPEN_SOURCE_PROJECTS/${id}`} className="home-open-source-card-main">
              {project.image && (
                <ResponsiveImage
                  pictureClassName="home-open-source-image"
                  className="home-open-source-image-content"
                  src={`/archive/share/${project.image}`}
                  alt={`${project.title} preview`}
                  preset="card"
                  sizes="(max-width: 680px) 92px, 128px"
                  loading="lazy"
                />
              )}
              <div className="home-open-source-copy">
                <span className="home-card-meta">// PROJ_{id.toUpperCase()}</span>
                <h3>{project.title}</h3>
                <p>{project.description}</p>
                <Tags tags={project.tech.slice(0, 3)} concepts={project.concepts?.slice(0, 2)} />
              </div>
            </a>
{project.buttons?.map((button) => {
  const cfg = BUTTONS[button.type.toLowerCase() as keyof typeof BUTTONS]
  if (!cfg) return null

  const Icon = cfg.Icon
  return (
    <a
      key={button.url}
      className="c-page-action home-open-source-try"
      href={button.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {cfg.label}
      <Icon aria-hidden="true" />
    </a>
  )
})}
          </article>
        ))}
      </div>
      <MoreFooter path="#/open_source" label="View more open source projects" />
    </section>
  )
}
