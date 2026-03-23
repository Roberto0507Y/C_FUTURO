function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

export default function ProgressBar({ value, className }: { value: number; className?: string }) {
  const v = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div className={classNames("h-2 w-full rounded-full bg-gray-100 overflow-hidden", className)}>
      <div className="h-full rounded-full bg-blue-600" style={{ width: `${v}%` }} />
    </div>
  );
}