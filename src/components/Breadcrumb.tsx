type BreadcrumbProps = {
  path: string
  labels?: Readonly<Record<string, string>>
}

export default function Breadcrumb({ path, labels = {} }: Readonly<BreadcrumbProps>) {
  // Remove leading "#/" and split
  const parts = path.replace(/^#\//, "").split("/").filter(Boolean)

  // Build cumulative paths
  const buildPath = (index: number) => {
    return "#/" + parts.slice(0, index + 1).join("/")
  }

  return (
    <nav className="c-breadcrumb" aria-label="Breadcrumb">
      {/* Root */}
      <a href="#/">~/Home</a>

      {parts.map((part, i) => {
        const isLast = i === parts.length - 1
        const label = labels[part] ?? part

        return (
          <span key={i}>
            <span className="sep"> / </span>

            {isLast ? (
              // Last item → NOT a link
              <span className={"f-breadcrumb-active"}>{label}</span>
            ) : (
              <a href={buildPath(i)}>{label}</a>
            )}
          </span>
        )
      })}
    </nav>
  )
}
