"use client";
import { useState, useEffect } from "react";
import { api, Availability, LOCATION_COLORS, LocationInfo } from "@/app/lib/api";
import { DAYS_FULL_IT } from "@/app/lib/dates";

const LOCATIONS = Object.entries(LOCATION_COLORS).map(([code, v]) => ({ code, label: v.label }));

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  workSite: string;
  workSiteName?: string;
  date: string;           // ISO
  dayIndex: number;       // 0-4
  existing?: Availability | null;
  locations: LocationInfo[];
  preferredLocation?: string | null;
  hasCarUser: boolean;
  targetUserId?: number;
  targetUserName?: string;
}

export default function AvailModal({
  open, onClose, onSaved, workSite, workSiteName, date, dayIndex, existing, locations, preferredLocation, hasCarUser, targetUserId, targetUserName,
}: Props) {
  const [locationCode, setLocationCode] = useState(existing?.location_code ?? preferredLocation ?? locations[0]?.code ?? "VB");
  const [isDriver, setIsDriver] = useState(existing?.is_driver_volunteer ?? false);
  const [late, setLate] = useState(existing?.late_departure ?? "");
  const [removing, setRemoving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setLocationCode(existing?.location_code ?? preferredLocation ?? locations[0]?.code ?? "VB");
      setIsDriver(existing?.is_driver_volunteer ?? false);
      setLate(existing?.late_departure ?? "");
      setRemoving(false);
      setError("");
    }
  }, [open, existing, preferredLocation, locations]);

  if (!open) return null;

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      await api.setAvailability({
        ...(targetUserId ? { user_id: targetUserId } : {}),
        location_code: locationCode,
        work_site_code: workSite,
        date,
        is_driver_volunteer: isDriver,
        late_departure: late || null,
      });
      onSaved();
      onClose();
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    if (!existing) return;
    setRemoving(true);
    try {
      await api.deleteAvailability(existing.id);
      onSaved();
      onClose();
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Disponibilità</h2>
          {targetUserName && <p className="text-xs text-blue-600">Modifica per {targetUserName}</p>}
          <p className="text-sm text-gray-500">{DAYS_FULL_IT[dayIndex]} — sede {workSiteName ?? workSite}</p>
        </div>

        {/* Location picker */}
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-gray-700">Luogo di partenza</label>
          <div className="grid grid-cols-3 gap-2">
            {locations.map((location) => {
              const colors = LOCATION_COLORS[location.code] ?? {
                bg: "bg-gray-100", text: "text-gray-700", border: "border-gray-300",
              };
              const sel = locationCode === location.code;
              return (
                <button
                  key={location.code}
                  onClick={() => setLocationCode(location.code)}
                  className={`py-1.5 rounded-lg border text-xs font-medium transition-all
                    ${sel
                      ? `${colors.bg} ${colors.text} ${colors.border} ring-2 ring-offset-1 ring-current`
                      : "bg-gray-50 text-gray-500 border-gray-200 hover:border-gray-300"
                    }`}
                >
                  {location.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Driver volunteer */}
        {hasCarUser && (
          <label className="flex items-center gap-3 cursor-pointer select-none">
            <div
              onClick={() => setIsDriver(!isDriver)}
              className={`w-11 h-6 rounded-full transition-colors ${isDriver ? "bg-blue-600" : "bg-gray-200"}`}
            >
              <div className={`w-5 h-5 bg-white rounded-full shadow mt-0.5 transition-transform ${isDriver ? "translate-x-5" : "translate-x-0.5"}`} />
            </div>
            <span className="text-sm text-gray-700">
              Mi propongo come <strong>guidatore</strong>
            </span>
          </label>
        )}
        {!hasCarUser && (
          <p className="text-xs text-gray-400 italic">Non possiedi un&apos;auto — non puoi proporti come guidatore</p>
        )}

        {/* Late departure */}
        <div className="space-y-1">
          <label className="text-sm font-medium text-gray-700">Uscita tardiva</label>
          <input
            type="time"
            value={late}
            onChange={(e) => setLate(e.target.value)}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
            placeholder="Lascia vuoto se orario standard"
          />
          {late && (
            <p className="text-xs text-amber-600">⚠ Uscita prevista alle {late} — gli equipaggi potrebbero non attendere</p>
          )}
        </div>

        {error && <p className="text-sm text-red-500">{error}</p>}

        {/* Actions */}
        <div className="flex gap-2 pt-1">
          {existing && (
            <button
              onClick={handleRemove}
              disabled={removing}
              className="flex-1 py-2 rounded-xl border border-red-200 text-red-600 text-sm hover:bg-red-50 transition"
            >
              {removing ? "..." : "Rimuovi"}
            </button>
          )}
          <button
            onClick={onClose}
            className="flex-1 py-2 rounded-xl border border-gray-200 text-gray-600 text-sm hover:bg-gray-50 transition"
          >
            Annulla
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 py-2 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition"
          >
            {saving ? "..." : "Salva"}
          </button>
        </div>
      </div>
    </div>
  );
}
