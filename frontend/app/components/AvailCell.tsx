"use client";
import { LOCATION_COLORS } from "@/app/lib/api";

interface Props {
  locationCode?: string;
  locationName?: string;
  isDriver?: boolean;
  lateDeparture?: string | null;
  onClick?: () => void;
  isCurrentUser?: boolean;
  compact?: boolean;
}

export default function AvailCell({
  locationCode, locationName, isDriver, lateDeparture, onClick, isCurrentUser, compact,
}: Props) {
  const sizeClass = compact
    ? "w-8 h-8 text-xs md:w-10 md:h-9 md:text-sm"
    : "w-10 h-9 text-sm";

  if (!locationCode) {
    return (
      <button
        onClick={onClick}
        title="Clicca per aggiungere disponibilità"
        className={`${sizeClass} rounded-lg border border-dashed border-gray-200
          hover:border-gray-400 hover:bg-gray-50 transition-all text-gray-300
          ${isCurrentUser ? "cursor-pointer" : "cursor-default opacity-40"}`}
      >
        ·
      </button>
    );
  }

  const colors = LOCATION_COLORS[locationCode] ?? {
    bg: "bg-gray-100", text: "text-gray-600", border: "border-gray-200", label: locationCode,
  };
  const label = locationName ?? colors.label;

  return (
    <button
      onClick={onClick}
      title={`${label}${isDriver ? " – Guidatore" : ""}${lateDeparture ? ` – Uscita: ${lateDeparture}` : ""}`}
      className={`relative ${sizeClass} rounded-lg border font-medium
        ${colors.bg} ${colors.text} ${colors.border}
        hover:scale-110 transition-transform shadow-sm
        ${isCurrentUser ? "ring-2 ring-offset-1 ring-current ring-opacity-30" : ""}`}
    >
      {isDriver ? <strong>G</strong> : ""}
      {lateDeparture && (
        <span className="absolute -top-1 -right-1 w-2 h-2 bg-amber-400 rounded-full border border-white" title={`Uscita: ${lateDeparture}`} />
      )}
    </button>
  );
}
