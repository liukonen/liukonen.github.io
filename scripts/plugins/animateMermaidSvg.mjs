const EDGE_CLASS_PATTERN = /flowchart-link|edge|messageLine|relationship|transition|relation|mindmap-link|\blink\b/i
const NUMBER_PATTERN = /[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi
const STEP_SECONDS = 0.9
const MAX_CYCLE_SECONDS = 30

function getAttribute(attributes, name) {
  const match = attributes.match(new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`, "is"))
  return match?.[2]
}

function getPathData(tag, attributes) {
  if (tag === "path") return getAttribute(attributes, "d")

  if (tag === "line") {
    const x1 = getAttribute(attributes, "x1")
    const y1 = getAttribute(attributes, "y1")
    const x2 = getAttribute(attributes, "x2")
    const y2 = getAttribute(attributes, "y2")
    return [x1, y1, x2, y2].every(value => value !== undefined)
      ? `M${x1} ${y1} L${x2} ${y2}`
      : undefined
  }

  const points = getAttribute(attributes, "points")
  const numbers = points?.match(NUMBER_PATTERN)
  if (!numbers || numbers.length < 4 || numbers.length % 2 !== 0) return undefined

  return numbers.reduce((path, value, index) => {
    if (index % 2 === 0) {
      return `${path}${index === 0 ? "M" : " L"}${value}`
    }
    return `${path} ${value}`
  }, "")
}

function escapeAttribute(value) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;")
}

function findFlowPaths(svg) {
  const paths = []
  const elementPattern = /<(path|line|polyline)\b([^>]*)>/gi

  for (const match of svg.matchAll(elementPattern)) {
    const [, tag, attributes] = match
    const classes = getAttribute(attributes, "class") ?? ""
    if (!EDGE_CLASS_PATTERN.test(classes)) continue

    const d = getPathData(tag.toLowerCase(), attributes)
    if (d) paths.push(d)
  }

  return paths
}

function buildFlowLayer(paths) {
  const stepSeconds = Math.min(STEP_SECONDS, MAX_CYCLE_SECONDS / paths.length)
  const cycleSeconds = stepSeconds * paths.length
  const slotPercent = 100 / paths.length
  const visiblePercent = slotPercent * 0.08
  const travelPercent = slotPercent * 0.78

  const particles = paths.map((d, index) => {
    const start = index * slotPercent
    const visible = start + visiblePercent
    const arrived = start + travelPercent
    const end = start + slotPercent
    const fade = Math.min(end + visiblePercent, 100)

    return `
      #mermaid-flow-edge-${index} {
        animation: mermaid-flow-edge-step-${index} ${cycleSeconds}s linear infinite;
      }

      #mermaid-flow-particle-${index} {
        animation: mermaid-flow-step-${index} ${cycleSeconds}s linear infinite;
      }

      @keyframes mermaid-flow-step-${index} {
        0%, ${start}% { opacity: 0; stroke-dashoffset: 0; }
        ${visible}% { opacity: 1; stroke-dashoffset: 0; }
        ${arrived}% { opacity: 1; stroke-dashoffset: -100; }
        ${end}%, 100% { opacity: 0; stroke-dashoffset: -100; }
      }

      @keyframes mermaid-flow-edge-step-${index} {
        0%, ${start}% { opacity: 0; }
        ${visible}% { opacity: 0.75; }
        ${end}% { opacity: 0.75; }
        ${fade}%, 100% { opacity: 0; }
      }
    `
  }).join("\n")

  const particlePaths = paths.map((d, index) => `
    <path
      id="mermaid-flow-edge-${index}"
      class="mermaid-flow-edge"
      d="${escapeAttribute(d)}"
      fill="none"
      stroke="#63d8ff"
      stroke-width="4"
      stroke-linecap="round"
      opacity="0"
      pointer-events="none"
    />
    <path
      id="mermaid-flow-particle-${index}"
      class="mermaid-flow-particle"
      d="${escapeAttribute(d)}"
      pathLength="100"
      fill="none"
      stroke="#63d8ff"
      stroke-width="4"
      stroke-linecap="round"
      stroke-dasharray="8 92"
      stroke-dashoffset="0"
      opacity="0"
      pointer-events="none"
    />
  `).join("\n")

  return {
    styles: `
      .mermaid-flow-edge,
      .mermaid-flow-particle {
        filter: drop-shadow(0 0 4px #38bdf8);
      }
      ${particles}
      @media (prefers-reduced-motion: reduce) {
        .mermaid-flow-edge,
        .mermaid-flow-particle { display: none !important; }
      }
    `,
    paths: `<g class="mermaid-flow-layer" pointer-events="none">${particlePaths}</g>`
  }
}

export default function animateMermaidSvg(svg) {
  if (!/<svg\b/i.test(svg) || !/<\/svg\s*>/i.test(svg)) {
    throw new Error("Mermaid renderer did not return a valid SVG document")
  }

  if (svg.includes("mermaid-flow-layer")) return svg

  const paths = findFlowPaths(svg)
  if (paths.length === 0) {
    throw new Error("No Mermaid flow paths were found to animate")
  }

  const flowLayer = buildFlowLayer(paths)
  const withStyles = svg.replace(
    /(<svg\b[^>]*>)/i,
    `$1<style>${flowLayer.styles}</style>`
  )

  return withStyles.replace(/<\/svg\s*>/i, `${flowLayer.paths}</svg>`)
}
