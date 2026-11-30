type StatTone = "neutral" | "red" | "amber" | "green" | "blue";

const toneClass: Record<StatTone, string> = {
  neutral: "border-border/80 bg-surface",
  red: "border-red-200 bg-red-50",
  amber: "border-amber-200 bg-amber-50",
  green: "border-emerald-200 bg-emerald-50",
  blue: "border-sky-200 bg-sky-50"
};

const valueClass: Record<StatTone, string> = {
  neutral: "text-foreground",
  red: "text-red-700",
  amber: "text-amber-700",
  green: "text-emerald-700",
  blue: "text-sky-700"
};

export function StatCard({
  label,
  value,
  hint,
  tone = "neutral"
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: StatTone;
}) {
  return (
    <div className={`rounded-2xl border p-5 shadow-card ${toneClass[tone]}`}>
      <p className="stat-label">{label}</p>
      <p className={`stat-value ${valueClass[tone]}`}>{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
