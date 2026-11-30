import portfolioData from '../data/portfolio.json'
import Header from '../components/Header'
import Breadcrumb from '../components/Breadcrumb'
import FooterCounter from '../components/FooterCounter'
import BoxArrowUpRight from '~icons/bi/box-arrow-up-right'

export default function Labs() {

  const labEntries = Object.entries(portfolioData.archive)

  return (
    <div>
      <Breadcrumb path="#/ARCHIVE" />

      <div class="l-default-margin">
        <Header title='The Archive'
        subtitle="A collection of versions of this website, showcasing the evolution of design and content over time. Each entry represents a snapshot of the site's development, reflecting changes in layout, features, and overall aesthetic. Explore the archive to see how the site has transformed and to gain insights into the design decisions made throughout its history."
        >          
        </Header>
        <p>Versions below V1 reflect and are copies of my personal site that I had at UWM while I was a student.</p>
        <p>All links open in a new tab.</p>
      </div>

      <section className="c-archive-timeline" aria-label="Website history">
        {labEntries.map(([id, project]) => (
          <a
            key={id}
            href={'https://liukonen.github.io/archive/' + project.id + '/'}
            target="_blank"
            rel="noopener noreferrer"
            className="c-archive-entry no-decor"
          >
            <span className="c-archive-marker" aria-hidden="true" />
            <time className="c-archive-year" dateTime={project.year}>{project.year}</time>
            <div className="c-archive-copy">
              <span className="f-meta-xs">// {project.id.toUpperCase()}</span>
              <h2>{project.title}</h2>
              <p>{project.description}</p>
            </div>
            <BoxArrowUpRight className="c-archive-open" aria-hidden="true" />
          </a>
        ))}
      </section>
      <FooterCounter count={labEntries.length} />
    </div>
  )
}
