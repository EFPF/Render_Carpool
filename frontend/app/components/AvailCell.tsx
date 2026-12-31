"use client";
import { LOCATION_COLORS } from "@/app/lib/api";

interface Props {
  locationCode?: string;
  locationName?: string;
  isDriver?: boolean;
  lateDeparture?: string | null;
  onClick?: () => void;
  isCurrentUser?: boolean;
}

export default function AvailCell({
  locationCode, locationName, isDriver, lateDeparture, onClick, isCurrentUser,
}: Props) {
  if (!locationCode) {
    return (
      <button
        onClick={onClick}
        title="Clicca per aggiungere disponibilità"
        className={`w-10 h-9 rounded-lg border border-dashed border-gray-200 
          hover:border-gray-400 hover:bg-gray-50 transition-all text-gray-300 text-xs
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
      className={`relative w-10 h-9 rounded-lg border font-medium text-sm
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
