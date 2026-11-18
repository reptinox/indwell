import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import {
  savePreferredTranslation,
  type BibleTranslation,
} from "../services/translationService";

type BibleTranslationSettingsProps = {
  onBack: () => void;
};

function BibleTranslationSettings({ onBack }: BibleTranslationSettingsProps) {
  const { user, updateUser } = useAuth();

  const preferredTranslation = (user?.preferredTranslation ??
    "NIV") as BibleTranslation;

  const [selectedTranslation, setSelectedTranslation] =
    useState<BibleTranslation>(preferredTranslation);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleSave() {
    if (!user || saving || selectedTranslation === preferredTranslation) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const updatedUser = await savePreferredTranslation(selectedTranslation);
      updateUser(updatedUser);
      setMessage("Preferred translation saved successfully.");
    } catch {
      setError("Unable to save your preferred translation.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <h1>Bible Translation</h1>

      <div className="profile-detail-card">
        <button className="profile-back" type="button" onClick={onBack}>
          ←
        </button>

        <h2>Preferred Translation</h2>

        <select
          value={selectedTranslation}
          disabled={!user || saving}
          onChange={(event) => {
            setSelectedTranslation(event.target.value as BibleTranslation);
            setMessage("");
          }}
        >
          <option value="NIV">NIV — New International Version</option>
          <option value="NLT">NLT — New Living Translation</option>
          <option value="NASB">NASB — New American Standard Bible</option>
        </select>

        {error && (
          <p className="profile-feedback" role="alert">
            {error}
          </p>
        )}
        {message && <p className="profile-feedback">{message}</p>}

        <button
          className="preferred-save"
          type="button"
          disabled={
            !user || saving || selectedTranslation === preferredTranslation
          }
          onClick={handleSave}
        >
          {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </>
  );
}

export default BibleTranslationSettings;
