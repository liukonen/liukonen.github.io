import fs from "node:fs"
import parseFrontmatter from "./parseFrontmatter.mjs"
import markdownToHtml from "./markdownToHtml.mjs"
import renderMermaid from "./renderMermaid.mjs"

export default async function processMarkdownFile({
  id,
  type,
  srcPath,
  destPath,
  dirs,
  relpaths,
  cache
}) {
  let { data, content } = parseFrontmatter(
    fs.readFileSync(srcPath, "utf8")
  )

  const diagrams = []

  if (type === "studies") {
    const sections = [
      ...content.matchAll(
        /(?:^|\r?\n)(?:-{5,}[ \t]*\r?\n+)?## The Mermaid Logic[^\r\n]*\r?\n[\s\S]*?```mermaid([\s\S]*?)```/g
      )
    ]

    for (const section of sections) {
      const code = section[1].trim()
      const { animatedSvgName, animatedSvgPath, svgName } =
        await renderMermaid(code, id, dirs[type].dest, cache)
      const diagramName =
        animatedSvgName && fs.existsSync(animatedSvgPath)
          ? animatedSvgName
          : svgName

      diagrams.push({
        title: data.diagramtitle || "System architecture",
        src: `.${relpaths[type]}/${svgName}`,
        animatedSrc: `.${relpaths[type]}/${diagramName}`
      })
      content = content.replace(section[0], "\n")
    }
  }

  // Mermaid blocks
  const matches = [...content.matchAll(/```mermaid([\s\S]*?)```/g)]
  for (const m of matches) {
    const code = m[1].trim()

    const svgDir =
      type === "about" || type === "footer"
        ? "./public"
        : dirs[type].dest

    const { svgName, animatedSvgName, animatedSvgPath } = await renderMermaid(
      code,
      id,
      svgDir,
      cache
    )
    const diagramName =
      animatedSvgName && fs.existsSync(animatedSvgPath)
        ? animatedSvgName
        : svgName

    const rel =
      type === "about" || type === "footer"
        ? `./${diagramName}`
        : `.${relpaths[type]}/${diagramName}`
    const imgHtml = `<img src="${rel}" alt="Animated data-flow diagram" style="cursor: zoom-in;" onclick="window.dispatchEvent(new CustomEvent('open-diagram', { detail: '${rel}' }))" />`;
    content = content.replace(m[0], imgHtml);
    //content = content.replace(m[0], `![Architecture Diagram](${rel})`)
  }

  const enrichedHtml = markdownToHtml(content, data.glossary)

  // Showcase-only flag
  const hasCaseStudy =
    type === "showcase" &&
    fs.readdirSync(dirs.studies.src)
      .map(f => f.toLowerCase())
      .includes(`${id.toLowerCase()}.md`)

  const output = {
    ...data,
    content: enrichedHtml,
    ...(diagrams.length > 0 && { diagrams }),
    ...(type === "showcase" && { hasCaseStudy }),
    id
  }

  fs.writeFileSync(destPath, JSON.stringify(output, null, 2))
  return output
}
