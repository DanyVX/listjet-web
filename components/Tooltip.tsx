"use client";

import { useId, useState } from "react";

// Small "?" glossary hint for eBay jargon (MPN, Item Specifics, Category
// ID, Business Policies, Compatibility, ...). Never assume the user
// already knows what these terms mean — one hover/tap away from a plain
// explanation.
export default function Tooltip({
  label,
  children,
  id: suppliedId,
}: {
  label: string;
  id?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const generatedId = useId();
  const id = suppliedId ?? generatedId;

  return (
    <span
      className="lj-tooltip-wrap"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      <button
        type="button"
        className="lj-tooltip-trigger"
        aria-describedby={id}
        aria-label={`What is this? ${label}`}
        onClick={(e) => {
          e.preventDefault();
          setOpen((o) => !o);
        }}
      >
        ?
      </button>
      <span role="tooltip" id={id} className="lj-tooltip-bubble" hidden={!open}>
        {children}
      </span>
    </span>
  );
}

// Inline label + tooltip helper — the common case of "Field Name [?]".
export function TipLabel({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--lj-s1)" }}>
      {text}
      <Tooltip label={text}>{children}</Tooltip>
    </span>
  );
}
