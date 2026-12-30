import type { ComponentPropsWithoutRef, ReactNode } from "react";
import {CompactField} from "./CompactField";
import RequiredMark from "./RequiredMark";

export default function NameField({
  label,
  ...props
}: ComponentPropsWithoutRef<"input"> & { label: ReactNode }) {
  return (
    <CompactField label={<>{label}<RequiredMark/></>}><input required maxLength={200} {...props}/></CompactField>
  );
}
