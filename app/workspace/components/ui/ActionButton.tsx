"use client";
import type { ButtonHTMLAttributes } from "react";
/** Shared icon/text action; native button semantics and caller handlers are preserved. */
export default function ActionButton({
  className = "",
  type = "button",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...props} type={type} className={"action-button " + className}>
      {children}
    </button>
  );
}
