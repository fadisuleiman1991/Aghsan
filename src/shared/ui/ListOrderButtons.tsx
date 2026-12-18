"use client";
import { ChevronDown, ChevronUp } from "lucide-react";

export default function ListOrderButtons({
  index,
  count,
  earlier,
  later,
  label,
  onMove,
}: {
  index: number;
  count: number;
  earlier: string;
  later: string;
  label: string;
  onMove: (delta: -1 | 1) => void;
}) {
  return (
    <>
      <button
        type="button"
        className="icon-button"
        disabled={index === 0}
        aria-label={earlier + " " + label}
        title={earlier}
        onClick={() => onMove(-1)}
      >
        <ChevronUp size={18} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="icon-button"
        disabled={index === count - 1}
        aria-label={later + " " + label}
        title={later}
        onClick={() => onMove(1)}
      >
        <ChevronDown size={18} aria-hidden="true" />
      </button>
    </>
  );
}
