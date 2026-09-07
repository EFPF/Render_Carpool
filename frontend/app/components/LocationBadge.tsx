"use client";
import { LOCATION_COLORS } from "@/app/lib/api";

interface Props {
  code: string;
  isDriver?: boolean;
  className?: string;
}

export default function LocationBadge({ code, isDriver, className = "" }: Props) {
  const colors = LOCATION_COLORS[code] ?? {
    bg: "bg-gray-100", text: "text-gray-700", border: "border-gray-300", label: code,
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-medium
        ${colors.bg} ${colors.text} ${colors.border} ${className}`}
    >
      {isDriver && <strong className="font-black">G</strong>}
      {colors.label}
    </span>
  );
}
