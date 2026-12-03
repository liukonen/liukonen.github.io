import imageManifest from "../data/responsive-images.json"

type ImagePreset = "avatar" | "logo" | "card"
type ImageVariant = { width: number; src: string }
type ImageFormats = { avif: ImageVariant[]; webp: ImageVariant[] }
type ResponsiveImageMap = {
  images: Record<string, { presets: Partial<Record<ImagePreset, ImageFormats>> }>
}

type ResponsiveImageProps = Readonly<{
  src: string
  alt: string
  preset: ImagePreset
  className?: string
  pictureClassName?: string
  sizes?: string
  loading?: "eager" | "lazy"
  fetchpriority?: "high" | "low" | "auto"
  onError?: (event: Event) => void
}>

const defaultSizes: Record<ImagePreset, string> = {
  avatar: "140px",
  logo: "80px",
  card: "(max-width: 680px) 92px, 160px"
}

function getSourcePath(src: string) {
  try {
    return decodeURIComponent(new URL(src, "https://liukonen.dev").pathname)
  } catch {
    return src
  }
}

function toSrcSet(variants: ImageVariant[]) {
  return variants.map(({ src, width }) => `${src} ${width}w`).join(", ")
}

export default function ResponsiveImage({
  src,
  alt,
  preset,
  className,
  pictureClassName,
  sizes,
  loading = "lazy",
  fetchpriority,
  onError
}: ResponsiveImageProps) {
  const source = (imageManifest as ResponsiveImageMap).images?.[getSourcePath(src)]?.presets[preset]
  const imageSizes = sizes ?? defaultSizes[preset]

  if (!source) {
    return <img src={src} alt={alt} className={className} loading={loading} fetchpriority={fetchpriority} onError={onError} />
  }

  return (
    <picture className={pictureClassName}>
      <source type="image/avif" srcSet={toSrcSet(source.avif)} sizes={imageSizes} />
      <source type="image/webp" srcSet={toSrcSet(source.webp)} sizes={imageSizes} />
      <img src={source.webp[0]?.src ?? src} alt={alt} className={className} loading={loading} fetchpriority={fetchpriority} onError={onError} />
    </picture>
  )
}
