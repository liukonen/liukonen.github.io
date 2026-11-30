import { useState, useEffect } from 'preact/hooks'
import { fetchDevArticles, DevArticle } from '../services/devToService'
import Breadcrumb from '../components/Breadcrumb'
import FooterCounter from '../components/FooterCounter'
import Header from '../components/Header'
import { getWriteupSlug } from '../services/devToService'

import ArrowRight from '~icons/bi/arrow-right'


export default function Articles() {
  const [articles, setArticles] = useState<DevArticle[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // 1000 is the max limit for a single page on the Dev.to API
    fetchDevArticles('liukonen', 30)
      .then(data => {
        setArticles(data)
        setLoading(false)
      })
  }, [])

  return (
    <div>
      <Breadcrumb path="#/ARTICLES" />

      <Header title="Writeups, Guides, and Tutorials" subtitle="Technical documentation and architectural insights from my dev.to profile" />

      {loading ? (
        <div>PULLING_REMOTE_DATA...</div>
      ) : (
        <div className="home-article-list">
          {articles.map(article => (
            <a
              key={article.id}
              href={`#/writeups/${getWriteupSlug(article)}`}
              className="c-art-row"
            >
              <div className="home-article-entry">
                <div className="home-article-copy">
                  <h3>{article.title}</h3>
                  <p className="home-article-description">{article.description}</p>
                  {article.tag_list.length > 0 && (
                    <div className="home-article-tags">
                      {article.tag_list.map(tag => <span key={tag} className="tag c-topic-tag c-topic-tag--concept">{tag}</span>)}
                    </div>
                  )}
                </div>
                <div className="home-article-meta">
                  <time dateTime={article.published_at}>
                    {new Date(article.published_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: '2-digit' })}
                  </time>
                  <span>{article.reading_time_minutes} min read</span>
                  <span className="home-preview-label">Read writeup <ArrowRight aria-hidden="true" /></span>
                </div>
              </div>
            </a>
          ))}
        </div>

      )}
      {!loading && <FooterCounter count={articles.length} />}
    </div>
  )
}
