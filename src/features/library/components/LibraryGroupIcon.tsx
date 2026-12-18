import { Globe, Lock, Users } from "lucide-react";

export default function LibraryGroupIcon({
  id,
  typeView,
  type,
}: {
  id: string;
  typeView: boolean;
  type?: { icon: string; color: string };
}) {
  if (typeView)
    return (
      <span aria-hidden="true" style={{ color: type?.color }}>
        {type?.icon || "◇"}
      </span>
    );
  const Icon = id === "private" ? Lock : id === "public" ? Globe : Users;
  return <Icon size={16} aria-hidden="true" />;
}
