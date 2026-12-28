import BoxArrowUpRightIcon from "~icons/bi/box-arrow-up-right"
import DownloadIcon from "~icons/bi/download"
import GithubIcon from "~icons/bi/github"
import MSIcon from "~icons/bi/microsoft"
import ChocoIcon from "~icons/bi/box-seam"

type ProjectAction = Readonly<{ type: string; url: string }>

type ProjectActionsProps = Readonly<{
  actions: readonly ProjectAction[]
  projectTitle: string
  className?: string
}>

function getActionDetails(type: string) {
  switch (type.toLowerCase()) {
    case "website":
      return { label: "Try it", Icon: BoxArrowUpRightIcon }
    case "source":
      return { label: "View source", Icon: GithubIcon }
    case "release":
      return { label: "View releases", Icon: DownloadIcon }
    case "ext":
      return { label: "Marketplace", Icon: MSIcon }
    case "site":
      return { label: "Visit Site", Icon: BoxArrowUpRightIcon}
    case "choco":
      return { label: "Visit Chocolatey", Icon: ChocoIcon}
    default:
      return { label: `View ${type.toLowerCase()}`, Icon: BoxArrowUpRightIcon }
  }
}

export default function ProjectActions({ actions, projectTitle, className = "" }: ProjectActionsProps) {
  return (
    <div className={`c-open-source-actions ${className}`.trim()} role="group" aria-label={`${projectTitle} actions`}>
      {actions.map(action => {
        const { label, Icon } = getActionDetails(action.type)

        return (
          <a
            key={`${action.type}-${action.url}`}
            className="c-page-action c-open-source-action"
            href={action.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${label} for ${projectTitle}`}
          >
            <Icon aria-hidden="true" />
            <span>{label}</span>
          </a>
        )
      })}
    </div>
  )
}
