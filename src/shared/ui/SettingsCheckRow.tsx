"use client";
import { Check } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
/** Native keyboard-accessible checkbox with a trailing check mark instead of a box. */
export default function SettingsCheckRow({ children, ...input }: Omit<ComponentProps<"input">,"type"|"children"> & {children:ReactNode}) {
  return <label className="settings-check-row">
    <input {...input} type="checkbox" />
    <bdi>{children}</bdi><span className="settings-check-mark" aria-hidden="true"><Check size={18}/></span>
  </label>;
}
