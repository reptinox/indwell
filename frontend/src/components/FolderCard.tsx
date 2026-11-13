
import { useState } from 'react'

type FolderCardProps = {
  name: string
  color: string
  onClick: () => void
  onEdit?: () => void
  onDelete?: () => void
}

export default function FolderCard({
  name,
  color,
  onClick,
  onEdit,
  onDelete,
}: FolderCardProps) {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div
      className="verse-folder-wrapper"
      style={{ backgroundColor: color }}
    >
      <button
        type="button"
        className="verse-folder-card"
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

      {onEdit && onDelete && (
        <div className="verse-folder-menu-container">
          <button
            type="button"
            className="verse-folder-menu-button"
            aria-label={`Options for ${name}`}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(open => !open)}
          >
            ⋯
          </button>

          {menuOpen && (
            <div className="verse-folder-menu">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  onEdit()
                }}
              >
                Edit Folder
              </button>

              <button
                type="button"
                className="verse-folder-delete-option"
                onClick={() => {
                  setMenuOpen(false)
                  onDelete()
                }}
              >
                Delete Folder
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
