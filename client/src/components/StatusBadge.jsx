const dots = {
  Available: "bg-green-500",
  "In Use": "bg-blue-500",
  Maintenance: "bg-amber-500",
  Active: "bg-blue-500",
  Completed: "bg-zinc-500"
};

// A dot plus the label, so colour never carries the meaning alone
export default function StatusBadge({ status }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span
        className={`h-1.5 w-1.5 rounded-full ${dots[status] || "bg-zinc-500"}`}
        aria-hidden="true"
      />
      {status}
    </span>
  );
}