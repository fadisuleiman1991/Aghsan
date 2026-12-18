"use client";
import { messages } from "../i18n/translations";
import React, { useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { usePreferences } from "../../features/preferences/preferences";
export default function PasswordInput(
  props: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">,
) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [visible, setVisible] = useState(false);
  const { t } = usePreferences();
  return (
    <span className="password-input">
      <input {...props} ref={inputRef} type={visible ? "text" : "password"} />
      <button
        type="button"
        className="icon-button password-visibility-toggle"
        aria-label={t(visible ? messages.hidePassword : messages.showPassword)}
        aria-pressed={visible}
        onPointerDown={(event) => {
          // Keep the keyboard and dialog in place while the password is being typed.
          const input = inputRef.current;
          if (event.button === 0 && input?.ownerDocument.activeElement === input) {
            event.preventDefault();
          }
        }}
        onClick={() => setVisible((value) => !value)}
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </span>
  );
}
