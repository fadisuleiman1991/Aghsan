import type { ReactNode } from "react";
/** Keep the count and its noun separated regardless of JSX layout or locale. */
export default function CountLabel({
  count,
  label,
}: {
  count: number;
  label: ReactNode;
}) {
  return (
    <span className="count-label">
      {count} {label}
    </span>
  );
}
