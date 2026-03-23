function classNames(...xs: Array<string | false | undefined | null>) {
  return xs.filter(Boolean).join(" ");
}

type Tone = "gray" | "blue" | "green" | "amber" | "red";

type Props = {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
};

export default function Badge({ children, tone = "gray", className }: Props) {
  const style =
    tone === "blue"
      ? "bg-blue-50 text-blue-700 ring-blue-100"
      : tone === "green"
        ? "bg-green-50 text-green-700 ring-green-100"
        : tone === "amber"
          ? "bg-amber-50 text-amber-800 ring-amber-100"
          : tone === "red"
            ? "bg-red-50 text-red-700 ring-red-100"
            : "bg-gray-50 text-gray-700 ring-gray-100";

  return (
    <span className={classNames("inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold ring-1", style, className)}>
      {children}
    </span>
  );
}