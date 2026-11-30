export interface DevArticle {
  id: number
  title: string
  description: string
  url: string
  published_at: string
  tag_list: string[]
  reading_time_minutes: number
  body_html?: string
}

export function getWriteupSlug(article: Pick<DevArticle, 'id' | 'title'>) {
  const words = article.title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .split('-')
    .filter(Boolean)

  let titleSlug = ''
  for (const word of words) {
    if (titleSlug && `${titleSlug}-${word}`.length > 32) break
    titleSlug = titleSlug ? `${titleSlug}-${word}` : word.slice(0, 32)
    if (word.length > 32) break
  }

  return `${titleSlug || 'writeup'}-${article.id.toString(36)}`
}

export function getDevArticleIdFromWriteupSlug(slug: string) {
  const encodedId = slug.slice(slug.lastIndexOf('-') + 1)
  if (!/^[a-z0-9]+$/i.test(encodedId)) return null

  const id = Number.parseInt(encodedId, 36)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}


export const fetchDevArticles = async (username: string, count: number = 3): Promise<DevArticle[]> => {
  const MASTER_LIMIT = 100 
  const CACHE_KEY = `devto_master_${username}`
  const TTL = 3600000
  
  const cached = localStorage.getItem(CACHE_KEY)

  if (cached) {
    const { timestamp, data } = JSON.parse(cached)
    const isExpired = Date.now() - timestamp > TTL
    if (!isExpired) {
        return (data.length >= count) ? data.slice(0, count) : data  
    }
  }

  try {
    const fetchLimit = Math.max(count, MASTER_LIMIT) 
    const response = await fetch(
      `https://dev.to/api/articles?username=${username}&per_page=${fetchLimit}`
    )
    if (!response.ok) throw new Error("Upstream connection failed")
    const data = await response.json()
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      timestamp: Date.now(),
      data: data
    }))
    return data.slice(0, count)
  } catch (err) {
    console.error("[System] Article sync failed. Falling back to empty set.", err)
    return []
  }
}

export const fetchDevArticle = async (articleId: number): Promise<DevArticle | null> => {
  const CACHE_KEY = `devto_article_${articleId}`
  const TTL = 86400000 // 24 hours
  
  const cached = localStorage.getItem(CACHE_KEY)
  if (cached) {
    const { timestamp, data } = JSON.parse(cached)
    const isExpired = Date.now() - timestamp > TTL
    if (!isExpired) {
      return data
    }
  }

  try {
    const response = await fetch(`https://dev.to/api/articles/${articleId}`)
    if (!response.ok) throw new Error("Failed to fetch article content")
    const source = await response.json()
    const article: DevArticle = {
      id: Number(source.id),
      title: source.title ?? '',
      description: source.description ?? '',
      url: source.url ?? '',
      published_at: source.published_at ?? '',
      tag_list: Array.isArray(source.tag_list) ? source.tag_list : [],
      reading_time_minutes: Number(source.reading_time_minutes) || 0,
      body_html: source.body_html ?? ''
    }
    
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      timestamp: Date.now(),
      data: article
    }))
    
    return article
  } catch (err) {
    console.error("[System] Article content fetch failed.", err)
    return null
  }
}
