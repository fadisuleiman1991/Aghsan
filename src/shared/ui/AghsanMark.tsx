import { GitBranch } from "lucide-react";

export default function AghsanMark({ size }: { size: number }) {
  return (
    <span className="brand-mark" aria-hidden="true">
      <GitBranch size={size} />
    </span>
  );
}
