import { useEffect, useState } from 'preact/hooks'
import Breadcrumb from '../components/Breadcrumb'
import Tags from '../components/Tags'
import ArrowLeftIcon from '~icons/bi/arrow-left'
import {
  fetchDevArticle,
  getDevArticleIdFromWriteupSlug,
  DevArticle
} from '../services/devToService'

function removeRepeatedLead(bodyHtml: string, description: string) {
  if (!bodyHtml || !description) return bodyHtml

  const content = document.createElement('div')
  content.innerHTML = bodyHtml

  const firstElement = content.firstElementChild
  if (firstElement?.tagName !== 'BLOCKQUOTE') return bodyHtml

  const normalize = (text: string) => text.replace(/\s+/g, ' ').trim().toLowerCase()
  const summary = normalize(description).replace(/(?:\.{3}|…)+$/, '').trim()
  const lead = normalize(firstElement.textContent ?? '')

  if (summary.length >= 32 && lead.startsWith(summary)) {
    firstElement.remove()
    return content.innerHTML
  }

  return bodyHtml
}

export default function WriteupDetail({ id }: Readonly<{ id: string }>) {
  const [article, setArticle] = useState<DevArticle | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const articleId = getDevArticleIdFromWriteupSlug(id)

    setArticle(null)
    setLoading(true)

    if (!articleId) {
      setLoading(false)
      return () => { active = false }
    }

    fetchDevArticle(articleId).then(result => {
      if (!active) return
      setArticle(result)
      setLoading(false)
    }).catch(() => {
      if (active) setLoading(false)
    })

    return () => { active = false }
  }, [id])

  const publishedDate = article?.published_at
    ? new Date(article.published_at)
    : null
  const bodyHtml = article
    ? removeRepeatedLead(article.body_html ?? '', article.description)
    : ''

  return (
    <section className="c-writeup-page">
      <Breadcrumb
        path={`#/writeups/${id}`}
        labels={{
          writeups: 'Writeups',
          [id]: article?.title ?? 'Writeup'
        }}
      />

      {loading ? (
        <div className="c-writeup-status f-font-mono">FETCHING_WRITEUP...</div>
      ) : article ? (
        <>
          <div className="c-writeup-toolbar">
            <a href="#/writeups" className="c-page-action">
              <ArrowLeftIcon aria-hidden="true" />
              Browse writeups
            </a>
          </div>

          <header className="c-writeup-header">
            <h1>{article.title}</h1>
          </header>

          <div className="c-writeup-meta">
            <div className="c-writeup-byline">
              {publishedDate && !Number.isNaN(publishedDate.getTime()) && (
                <time dateTime={article.published_at}>
                  {publishedDate.toLocaleDateString('en-US', {
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric'
                  })}
                </time>
              )}
              <span>{article.reading_time_minutes} min read</span>
            </div>
            {article.tag_list.length > 0 && <Tags tags={article.tag_list} />}
          </div>

          {bodyHtml ? (
            <article
              className="c-writeup-content"
              dangerouslySetInnerHTML={{ __html: bodyHtml }}
            />
          ) : (
            <div className="c-writeup-status">Article content is unavailable.</div>
          )}

          <footer className="c-writeup-footer">
            <span>END_OF_WRITEUP</span>
            {article.url && (
              <a href={article.url} target="_blank" rel="noopener noreferrer">
                View the original on DEV ↗
              </a>
            )}
          </footer>
        </>
      ) : (
        <div className="c-writeup-not-found">
          <h1>Writeup not found</h1>
          <p>This article may have been removed or its link may be invalid.</p>
          <a href="#/writeups" className="c-page-action">
            <ArrowLeftIcon aria-hidden="true" />
            Browse writeups
          </a>
        </div>
      )}
    </section>
  )
}
