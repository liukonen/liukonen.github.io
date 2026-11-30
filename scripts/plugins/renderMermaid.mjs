import fs from "node:fs"
import https from "node:https"
import { getHash } from "./utils.mjs"
import animateMermaidSvg from "./animateMermaidSvg.mjs"

function assertSvgDocument(svg) {
  if (!/<svg\b/i.test(svg) || !/<\/svg\s*>/i.test(svg)) {
    throw new Error("Mermaid renderer did not return a valid SVG document")
  }
}

function writeAnimatedSvg(svg, animatedSvgPath) {
  try {
    fs.writeFileSync(animatedSvgPath, animateMermaidSvg(svg))
    return true
  } catch {
    try {
      if (fs.existsSync(animatedSvgPath)) fs.unlinkSync(animatedSvgPath)
    } catch {}
    return false
  }
}

export default async function renderMermaid(code, id, destDir, cache) {
  const dHash = getHash(code)
  const svgName = `${id}-${dHash.slice(0, 8)}.svg`
  const svgPath = `${destDir}/${svgName}`
  const animatedSvgName = `${id}-${dHash.slice(0, 8)}-animated.svg`
  const animatedSvgPath = `${destDir}/${animatedSvgName}`

  if (cache[id + dHash] === dHash && fs.existsSync(svgPath)) {
    const svg = fs.readFileSync(svgPath, "utf8")
    assertSvgDocument(svg)
    writeAnimatedSvg(svg, animatedSvgPath)

    return {
      svgName,
      svgPath,
      animatedSvgName,
      animatedSvgPath,
      rendered: false,
      cached: true
    }
  }

  const payload = Buffer.from(
    JSON.stringify({ code, mermaid: { theme: "dark" } })
  ).toString("base64")

  const svg = await new Promise((resolve, reject) => {
    https
      .get(`https://mermaid.ink/svg/${payload}`, (res) => {
        const chunks = []
        res.on("data", (c) => chunks.push(c))
        res.on("end", () => {
          const body = Buffer.concat(chunks).toString("utf8")
          if (res.statusCode !== 200) {
            reject(new Error(`Mermaid renderer returned HTTP ${res.statusCode}`))
            return
          }

          resolve(body)
        })
      })
      .on("error", reject)
  })

  assertSvgDocument(svg)
  fs.writeFileSync(svgPath, svg)
  writeAnimatedSvg(svg, animatedSvgPath)
  cache[id + dHash] = dHash

  return {
    svgName,
    svgPath,
    animatedSvgName,
    animatedSvgPath,
    rendered: true,
    cached: false
  }
}
