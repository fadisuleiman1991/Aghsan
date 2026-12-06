"use client";
import { useEffect, useId, useState } from "react";
import { messages } from "../../translations";
import { api } from "../api";
import { useWorkspace } from "../context";

export default function TreeTranslationOption({ checked, onChange, disabled }: {
  checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean;
}) {
  const { $tr } = useWorkspace();
  const describedBy = useId();
  const [available, setAvailable] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    let current = true;
    void api("/api/translate-tree").then(
      (result) => { if (current) setAvailable(result?.available === true); },
      () => { if (current) setAvailable(false); },
    );
    return () => { current = false; };
  }, []);
  return (
    <>
      <label className="check-label">
        <input type="checkbox" checked={checked} disabled={disabled || available !== true}
          aria-describedby={describedBy} onChange={(event) => onChange(event.target.checked)} />
        {$tr(messages.treeTranslateOptIn)}
      </label>
      <p className="muted" id={describedBy}>
        {$tr(available === false ? messages.treeTranslateSetupRequired : messages.treeTranslateDisclosure)}
      </p>
    </>
  );
}
