import { useState } from "react";

export type VerseFolder = {
  id: number;
  name: string;
  color: string;
};

type FolderFormProps = {
  folder?: VerseFolder;
  onClose: () => void;
  onSaved: (folder: VerseFolder) => void;
};

const FOLDER_COLORS = [
  "#79927C",
  "#709DA5",
  "#829CC1",
  "#A194C4",
  "#C58E9D",
  "#BD8976",
  "#C5A064",
  "#87986D",
  "#5F9C91",
  "#8B959B",
];

export default function FolderForm({
  folder,
  onClose,
  onSaved,
}: FolderFormProps) {
  const [name, setName] = useState(folder?.name ?? "");
  const [color, setColor] = useState(folder?.color ?? FOLDER_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const isEditing = folder !== undefined;

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = name.trim();

    if (!trimmedName || trimmedName.length > 100 || saving) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        isEditing ? `/api/verse-folders/${folder.id}` : "/api/verse-folders",
        {
          method: isEditing ? "PUT" : "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            "X-Indwell-Request": "1",
          },
          body: JSON.stringify({
            name: trimmedName,
            color,
          }),
        },
      );

      if (!response.ok) {
        throw new Error("Unable to save folder.");
      }

      const savedFolder: VerseFolder = await response.json();
      onSaved(savedFolder);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="folder-modal-backdrop">
      <div
        className="folder-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="folder-modal-title"
      >
        <h2 id="folder-modal-title">
          {isEditing ? "Edit Folder" : "Create Folder"}
        </h2>

        <form onSubmit={handleSave}>
          <label htmlFor="folder-name">Folder Name</label>

          <input
            id="folder-name"
            type="text"
            maxLength={100}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Faith, Peace, Prayer"
            autoFocus
            required
          />

          <label>Folder Color</label>

          <div
            className="folder-color-options"
            role="group"
            aria-label="Folder Color"
          >
            {FOLDER_COLORS.map((option, index) => (
              <button
                key={option}
                type="button"
                className={`folder-color-option ${color === option ? "selected" : ""}`}
                style={{ backgroundColor: option }}
                onClick={() => setColor(option)}
                aria-label={`Color ${index + 1}`}
                aria-pressed={color === option}
              />
            ))}
          </div>

          {error && (
            <p role="alert" className="folder-form-error">
              {error}
            </p>
          )}

          <div className="folder-form-actions">
            <button type="button" onClick={onClose} disabled={saving}>
              Cancel
            </button>

            <button type="submit" disabled={!name.trim() || saving}>
              {saving
                ? "Saving..."
                : isEditing
                  ? "Save Changes"
                  : "Create Folder"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
