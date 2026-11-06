type FolderCardProps = {
  name: string
  color: string
  onClick: () => void
}

export default function FolderCard({
  name,
  color,
  onClick,
}: FolderCardProps) {
  return (
    <button
      type="button"
      className="verse-folder-card"
      style={{ backgroundColor: color }}
      onClick={onClick}
    >
      <svg
        width="42"
        height="42"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
      </svg>

      <span>{name}</span>
    </button>
  )
}