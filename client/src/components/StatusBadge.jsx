const tones = {
  Available: "pill-ok",
  "In Use": "pill-use",
  Maintenance: "pill-warn",
  Active: "pill-use",
  Completed: "pill-neutral"
};

// A dot plus the label, so colour never carries the meaning alone
export default function StatusBadge({ status }) {
  return (
    <span className={`pill ${tones[status] || "pill-neutral"}`}>
      <span className="dot" aria-hidden="true" />
      {status}
    </span>
  );
}
