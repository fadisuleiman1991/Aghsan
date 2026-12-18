import type { ComponentPropsWithoutRef, ReactNode } from "react";
import RequiredMark from "./RequiredMark";

export default function NameField({
  label,
  ...props
}: ComponentPropsWithoutRef<"input"> & { label: ReactNode }) {
  return (
    <label>
      <span>
        {label}
        <RequiredMark />
      </span>
      <input required maxLength={200} {...props} />
    </label>
  );
}
