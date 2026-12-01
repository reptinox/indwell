import { useState } from "react";

type TimeSelectorProps = {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

export default function TimeSelector({
  label = "",
  value,
  onChange,
  disabled = false,
}: TimeSelectorProps) {
  const [expanded, setExpanded] = useState(false);
  const [hours, minutes] = value.split(":").map(Number);

  const displayHour = hours % 12 || 12;
  const period = hours >= 12 ? "PM" : "AM";

  // Show a 12-hour picker while keeping zero-padded 24-hour values for the API.
  function updateTime(hour: number, minute: number, ampm: string) {
    const hour24 = (hour % 12) + (ampm === "PM" ? 12 : 0);

    onChange(
      `${String(hour24).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    );
  }

  return (
    <div className="quiet-hours-time">
      <span className="quiet-hours-label">{label}</span>

      <button
        type="button"
        className={`quiet-hours-display ${expanded ? "active" : ""}`}
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        disabled={disabled}
      >
        <span className="quiet-hours-display-value">
          {displayHour}:{String(minutes).padStart(2, "0")} {period}
        </span>
        <span className="quiet-hours-edit">
          {expanded ? "Done" : "Edit time"}
        </span>
      </button>

      {expanded && (
        <div className="quiet-hours-time-selectors">
          <select
            aria-label={`${label} hour`}
            value={displayHour}
            disabled={disabled}
            onChange={(e) =>
              updateTime(Number(e.target.value), minutes, period)
            }
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((hour) => (
              <option key={hour} value={hour}>
                {hour}
              </option>
            ))}
          </select>

          <span>:</span>

          <select
            aria-label={`${label} minute`}
            value={minutes}
            disabled={disabled}
            onChange={(e) =>
              updateTime(displayHour, Number(e.target.value), period)
            }
          >
            {Array.from({ length: 60 }, (_, i) => i).map((minute) => (
              <option key={minute} value={minute}>
                {String(minute).padStart(2, "0")}
              </option>
            ))}
          </select>

          <select
            aria-label={`${label} AM or PM`}
            value={period}
            disabled={disabled}
            onChange={(e) => updateTime(displayHour, minutes, e.target.value)}
          >
            <option value="AM">AM</option>
            <option value="PM">PM</option>
          </select>
        </div>
      )}
    </div>
  );
}
