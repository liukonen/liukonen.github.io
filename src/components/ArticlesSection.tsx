import MoreFooter from "./MoreFooter"
import { useState, useEffect } from "preact/hooks"
import { fetchDevArticles, getWriteupSlug, DevArticle } from "../services/devToService"
import ArrowRight from '~icons/bi/arrow-right'


export default function ArticlesSection() {
  const [articles, setArticles] = useState<DevArticle[]>([])

  useEffect(() => {
    fetchDevArticles("liukonen", 4).then(setArticles).catch(console.error)
  }, [])

  return (
    <section id="writeups" className="l-showcase-grid">
      <div className="home-section-heading">
        <h2 className="home-section-title">Recent Writeups</h2>
        <a href="https://dev.to/liukonen" target="_blank" rel="noopener noreferrer">dev.to/liukonen ↗</a>
      </div>
      <p>
        Technical spikes, systems research, and a look at what it takes to bring sandbox experiments and homelab architectures into production.
      </p>
      <div className="home-article-list">
        {articles.map(article => <ArticleEntry key={article.id} article={article} />)}
      </div>
      <MoreFooter path="#/writeups" label="View more writeups" />
    </section>
  )
}

const ArticleEntry = ({ article }: { article: DevArticle }) =>
    <a
      href={`#/writeups/${getWriteupSlug(article)}`}
      className="c-art-row"
    >
    <div className="home-article-entry">
      <div className="home-article-copy">
        <h3>{article.title}</h3>
        {article.tag_list.length > 0 && <div className="home-article-tags">
          {article.tag_list.slice(0, 4).map(tag => <span className="tag c-topic-tag c-topic-tag--concept" key={tag}>{tag}</span>)}
        </div>}
      </div>
      <div className="home-article-meta">
        <time dateTime={article.published_at}>
          {new Date(article.published_at).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "2-digit" })}
        </time>
        <span className="home-preview-label">Read writeup <ArrowRight aria-hidden="true" /></span>
      </div>
    </div>
     </a>
