import fs from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"
import portfolio from "../src/data/portfolio.json" with { type: "json" }

const publicRoot = path.resolve("public")
const outputRoot = path.join(publicRoot, "optimized")
const manifestPath = path.resolve("src/data/responsive-images.json")
const compilerVersion = 1
const sourceGroups = new Map()

const widthPresets = {
  avatar: [160, 320, 640, 1024],
  logo: [80, 120, 160, 200],
  card: [160, 240, 320, 480, 640]
}

function normalizeImagePath(value) {
  if (!value) return null

  const url = new URL(value, "https://liukonen.dev")
  if (url.hostname !== "liukonen.dev") return null

  return decodeURIComponent(url.pathname)
}

function addSource(value, preset) {
  const publicPath = normalizeImagePath(value)
  if (!publicPath) return

  const presets = sourceGroups.get(publicPath) ?? new Set()
  presets.add(preset)
  sourceGroups.set(publicPath, presets)
}

addSource("/profile_image.png", "avatar")

for (const era of portfolio.eras) {
  addSource(era.logoUrl, "logo")
}

for (const project of Object.values(portfolio.labs)) {
  if (project.image) addSource(`/archive/share/${project.image}`, "card")
}

function imageOutputUrl(publicPath, width, format) {
  const base = publicPath.replace(/\.[^.]+$/, "")
  return encodeURI(`/optimized${base}-${width}.${format}`)
}

async function writeVariant(inputPath, publicPath, width, format) {
  const outputUrl = imageOutputUrl(publicPath, width, format)
  const outputPath = path.join(outputRoot, decodeURIComponent(outputUrl.slice("/optimized/".length)))
  await fs.mkdir(path.dirname(outputPath), { recursive: true })

  const pipeline = sharp(inputPath)
    .rotate()
    .resize({ width, fit: "inside", withoutEnlargement: true })

  if (format === "avif") {
    await pipeline.avif({ quality: 52, effort: 5 }).toFile(outputPath)
  } else {
    await pipeline.webp({ quality: 78, effort: 5 }).toFile(outputPath)
  }

  return { width, src: outputUrl }
}

const previousManifest = await fs.readFile(manifestPath, "utf8")
  .then(contents => JSON.parse(contents))
  .catch(() => null)
const manifest = { version: compilerVersion, images: {} }
let generatedVariantCount = 0
let reusedSourceCount = 0

for (const [publicPath, presets] of sourceGroups) {
  const inputPath = path.join(publicRoot, ...publicPath.slice(1).split("/"))
  const metadata = await sharp(inputPath).metadata()
  const inputStats = await fs.stat(inputPath)

  if (!metadata.width || !metadata.height || metadata.pages > 1) {
    throw new Error(`Cannot create static responsive variants for ${publicPath}`)
  }

  const entry = { width: metadata.width, height: metadata.height, presets: {} }

  for (const preset of presets) {
    const widths = [...new Set([
      ...widthPresets[preset].filter(width => width < metadata.width),
      metadata.width
    ])].sort((a, b) => a - b)

    const avif = widths.map(width => ({ width, src: imageOutputUrl(publicPath, width, "avif") }))
    const webp = widths.map(width => ({ width, src: imageOutputUrl(publicPath, width, "webp") }))
    entry.presets[preset] = { avif, webp }
  }

  const oldEntry = previousManifest?.version === compilerVersion
    ? previousManifest.images?.[publicPath]
    : undefined
  const outputs = Object.values(entry.presets)
    .flatMap(formats => [...formats.avif, ...formats.webp])
  const outputStats = await Promise.all(outputs.map(async output => {
    const outputPath = path.join(outputRoot, decodeURIComponent(output.src.slice("/optimized/".length)))
    return fs.stat(outputPath).catch(() => null)
  }))
  const canReuse = JSON.stringify(oldEntry) === JSON.stringify(entry)
    && outputStats.every(stats => stats && stats.mtimeMs >= inputStats.mtimeMs)

  if (canReuse) {
    manifest.images[publicPath] = oldEntry
    reusedSourceCount += 1
    continue
  }

  for (const formats of Object.values(entry.presets)) {
    for (const { width } of formats.avif) {
      await writeVariant(inputPath, publicPath, width, "avif")
      await writeVariant(inputPath, publicPath, width, "webp")
      generatedVariantCount += 2
    }
  }

  manifest.images[publicPath] = entry
}

const manifestContents = `${JSON.stringify(manifest, null, 2)}\n`
const previousContents = previousManifest ? `${JSON.stringify(previousManifest, null, 2)}\n` : ""
if (previousContents !== manifestContents) {
  await fs.writeFile(manifestPath, manifestContents)
}

console.log(`Generated ${generatedVariantCount} AVIF/WebP variants; reused ${reusedSourceCount} of ${sourceGroups.size} source images.`)
