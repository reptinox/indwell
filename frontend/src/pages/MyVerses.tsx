
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import FolderCard from '../components/FolderCard'
import FolderForm, { type VerseFolder } from '../components/FolderForm'
import SavedIcon from '../assets/SavedIcon.png'

export default function MyVerses() {
  const navigate = useNavigate()

  const [folders, setFolders] = useState<VerseFolder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showFolderForm, setShowFolderForm] = useState(false)

  useEffect(() => {
    async function loadFolders() {
      try {
        const response = await fetch('/api/verse-folders', {
          credentials: 'include',
        })

        if (!response.ok) {
          throw new Error('Failed to load folders.')
        }

        const data: VerseFolder[] = await response.json()
        setFolders(data)
      } catch {
        setError('Unable to load your folders.')
      } finally {
        setLoading(false)
      }
    }

    void loadFolders()
  }, [])

  function handleFolderSaved(savedFolder: VerseFolder) {
    setFolders(current => {
      const exists = current.some(folder => folder.id === savedFolder.id)

      const updated = exists
        ? current.map(folder =>
            folder.id === savedFolder.id ? savedFolder : folder
          )
        : [...current, savedFolder]

      return updated.sort((a, b) => a.name.localeCompare(b.name))
    })

    setShowFolderForm(false)
  }

  return (
    <main className="my-verses-page">
      <div className="my-verses-container">
        <h1>My Verses</h1>
        <p>Your personal Scripture collection.</p>

        <button
          type="button"
          className="all-verses-card"
          onClick={() => navigate('/my-verses/all')}
        >
          <img
            src={SavedIcon}
            alt=""
            className="all-verses-icon"
          />

          <span className="all-verses-details">
            <strong>All Verses</strong>
            <span>Every passage you've saved</span>
          </span>

          <span className="all-verses-arrow" aria-hidden="true">→</span>
        </button>

        <div className="my-folders-heading">
          <h2>My Folders</h2>

          <button
            type="button"
            className="add-folder-button"
            onClick={() => setShowFolderForm(true)}
          >
            + Add Folder
          </button>
        </div>

        {loading && <p>Loading folders...</p>}

        {error && <p role="alert">{error}</p>}

        {!loading && !error && folders.length === 0 && (
          <p>You haven't created any folders yet.</p>
        )}

        {!loading && !error && folders.length > 0 && (
          <div className="verse-folder-grid">
            {folders.map(folder => (
              <FolderCard
                key={folder.id}
                name={folder.name}
                color={folder.color}
                onClick={() => navigate(`/my-verses/folders/${folder.id}`)}
              />
            ))}
          </div>
        )}
      </div>

      {showFolderForm && (
        <FolderForm
          onClose={() => setShowFolderForm(false)}
          onSaved={handleFolderSaved}
        />
      )}
    </main>
  )
}
