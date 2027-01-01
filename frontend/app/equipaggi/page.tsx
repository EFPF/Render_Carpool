"use client";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/app/lib/store";
import { api, CrewGroup, LocationInfo, LOCATION_COLORS } from "@/app/lib/api";
import { getWeekDates, DAYS_IT, DAYS_FULL_IT, weekLabel } from "@/app/lib/dates";

function suggestedDriverId(members: CrewGroup["members"]): number | null {
  const candidates = members.filter(
    (member) => member.has_car && member.max_passengers >= members.length,
  );
  candidates.sort((a, b) =>
    Number(b.is_driver_volunteer) - Number(a.is_driver_volunteer)
    || a.g_factor - b.g_factor
    || a.user_id - b.user_id
  );
  return candidates[0]?.user_id ?? null;
}

export default function EquipaggiPage() {
  const { user, loadMe } = useAuthStore();
  const router = useRouter();
  const [weekOffset, setWeekOffset] = useState(0);
  const [sede, setSede] = useState("ARC");
  const [maxPax, setMaxPax] = useState(5);
  const [crews, setCrews] = useState<CrewGroup[]>([]);
  const [locations, setLocations] = useState<LocationInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [savedKeys, setSavedKeys] = useState<Set<string>>(new Set());
  const [overrideDriver, setOverrideDriver] = useState<Record<string, number>>({});

  useEffect(() => {
    loadMe().then(() => {
      if (!useAuthStore.getState().user) router.push("/login");
    });
  }, [loadMe, router]);

  useEffect(() => {
    const handler = (e: Event) => setSede((e as CustomEvent).detail);
    window.addEventListener("sedeChange", handler);
    return () => window.removeEventListener("sedeChange", handler);
  }, []);

  const dates = getWeekDates(weekOffset);

  const loadCrews = useCallback(async (date: string) => {
    setLoading(true);
    try {
      const [result, locationList] = await Promise.all([
        api.suggestCrews(date, sede, maxPax),
        api.locations(),
      ]);
      setCrews(result);
      setLocations(locationList);
      setOverrideDriver({});
    } finally {
      setLoading(false);
    }
  }, [sede, maxPax]);

  const [selectedDate, setSelectedDate] = useState<string>(dates[0]);

  useEffect(() => {
    setSelectedDate(dates[0]);
  }, [weekOffset]); // eslint-disable-line

  useEffect(() => {
    if (user) loadCrews(selectedDate);
  }, [user, selectedDate, sede, maxPax]); // eslint-disable-line

  if (!user) return null;

  const crewKey = (c: CrewGroup) => `${c.date}-${c.work_site_code}-${c.location_code}-${c.crew_index}`;

  const movePassenger = (userId: number, sourceKey: string, targetKey: string) => {
    setCrews((current) => {
      const source = current.find((crew) => crewKey(crew) === sourceKey);
      const target = current.find((crew) => crewKey(crew) === targetKey);
      if (
        !source
        || !target
        || source.date !== target.date
        || source.work_site_code !== target.work_site_code
        || source.location_code !== target.location_code
        || (overrideDriver[sourceKey] ?? source.suggested_driver_id) === userId
      ) {
        return current;
      }

      const passenger = source.members.find((member) => member.user_id === userId);
      if (!passenger) return current;

      const sourceMembers = source.members.filter((member) => member.user_id !== userId);
      const targetMembers = [...target.members, passenger];
      const sourceSuggested = source.suggested_driver_id != null
        && sourceMembers.some((member) => member.user_id === source.suggested_driver_id)
        ? source.suggested_driver_id
        : suggestedDriverId(sourceMembers);
      const targetSuggested = target.suggested_driver_id != null
        && targetMembers.some((member) => member.user_id === target.suggested_driver_id)
        ? target.suggested_driver_id
        : suggestedDriverId(targetMembers);

      return current.map((crew) => {
        const key = crewKey(crew);
        if (key === sourceKey) {
          return {
            ...crew,
            suggested_driver_id: sourceSuggested,
            members: sourceMembers.map((member) => ({
              ...member,
              is_suggested_driver: member.user_id === sourceSuggested,
            })),
          };
        }
        if (key === targetKey) {
          return {
            ...crew,
            suggested_driver_id: targetSuggested,
            members: targetMembers.map((member) => ({
              ...member,
              is_suggested_driver: member.user_id === targetSuggested,
            })),
          };
        }
        return crew;
      });
    });
  };

  const handleSave = async (crew: CrewGroup) => {
    const key = crewKey(crew);
    const driverId = overrideDriver[key] ?? crew.suggested_driver_id;
    if (!driverId) return alert("Nessun guidatore selezionato");
    const driver = crew.members.find((member) => member.user_id === driverId);
    if (!driver || crew.members.length > Math.min(maxPax, driver.max_passengers)) return;
    setSaving(key);
    try {
      await api.saveCrew({
        date: crew.date,
        location_code: crew.location_code,
        work_site_code: crew.work_site_code,
        driver_user_id: driverId,
        member_user_ids: crew.members.map((m) => m.user_id),
        max_size: maxPax,
      });
      setSavedKeys((prev) => new Set([...prev, key]));
    } catch (e: unknown) {
      alert((e as Error).message);
    } finally {
      setSaving(null);
    }
  };

  const colors = (code: string) => {
    const location = locations.find((item) => item.code === code);
    return {
      ...(LOCATION_COLORS[code] ?? { bg: "bg-gray-100", text: "text-gray-700", border: "border-gray-200", label: code }),
      label: location?.name ?? LOCATION_COLORS[code]?.label ?? code,
    };
  };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div className="flex items-center gap-2">
          <button onClick={() => setWeekOffset((w) => Math.max(0, w - 1))} disabled={weekOffset === 0} className="btn-secondary px-3 py-1.5 disabled:opacity-30">‹</button>
          <span className="text-sm font-semibold text-gray-800">{weekLabel(weekOffset)}</span>
          <button onClick={() => setWeekOffset((w) => Math.min(2, w + 1))} disabled={weekOffset === 2} className="btn-secondary px-3 py-1.5 disabled:opacity-30">›</button>
        </div>
        <div className="flex gap-2 items-center flex-wrap">
          <select value={maxPax} onChange={(e) => setMaxPax(Number(e.target.value))} className="input w-auto text-xs">
            <option value={5}>Max 5 persone/auto</option>
            <option value={4}>Max 4 persone/auto</option>
          </select>
        </div>
      </div>

      {/* Day selector */}
      <div className="grid grid-cols-5 gap-1 pb-1 md:flex md:gap-2">
        {dates.map((d, i) => (
          <button
            key={d}
            type="button"
            aria-label={`${DAYS_FULL_IT[i]} ${d.slice(8)}`}
            aria-pressed={selectedDate === d}
            onClick={() => setSelectedDate(d)}
            className={`min-w-0 rounded-xl px-1 py-2 text-[11px] text-center transition-colors md:px-4 md:text-sm md:whitespace-nowrap ${
              selectedDate === d ? "bg-blue-600 text-white font-medium shadow" : "bg-white border border-gray-200 text-gray-600 hover:border-gray-300"
            }`}
          >
            <span className="md:hidden">{DAYS_IT[i]}</span>
            <span className="hidden md:inline">{DAYS_FULL_IT[i]}</span>
            <span className="ml-0.5 opacity-60 text-[10px] md:ml-1 md:text-xs">{d.slice(8)}</span>
          </button>
        ))}
      </div>

      {loading && <div className="card py-12 text-center text-gray-400 text-sm">Calcolo equipaggi...</div>}

      {!loading && crews.length === 0 && (
        <div className="card py-12 text-center">
          <p className="text-gray-400 text-sm">Nessuna disponibilità per questo giorno</p>
        </div>
      )}

      {/* Crew cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {crews.map((crew) => {
          const key = crewKey(crew);
          const c = colors(crew.location_code);
          const isSaved = savedKeys.has(key);
          const driverId = overrideDriver[key] ?? crew.suggested_driver_id;
          const sameLocationCrews = crews.filter((other) =>
            other.date === crew.date
            && other.work_site_code === crew.work_site_code
            && other.location_code === crew.location_code
          );
          const otherCrews = sameLocationCrews.filter((other) => crewKey(other) !== key);
          const groupHasSavedCrew = sameLocationCrews.some((other) => savedKeys.has(crewKey(other)));
          const selectedDriver = crew.members.find((member) => member.user_id === driverId);
          const crewCapacity = selectedDriver ? Math.min(maxPax, selectedDriver.max_passengers) : maxPax;
          const overCapacity = crew.members.length > crewCapacity;

          return (
            <div key={key} className={`card space-y-3 ${isSaved ? "ring-2 ring-green-400" : ""}`}>
              {/* Header */}
              <div className="flex items-center justify-between">
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${c.bg} ${c.text} ${c.border}`}>
                  {c.label}
                  {crew.crew_index > 0 && <span className="ml-1 opacity-60">#{crew.crew_index + 1}</span>}
                </span>
                <span className={`text-xs ${overCapacity ? "font-medium text-red-600" : "text-gray-400"}`}>
                  {crew.members.length}/{crewCapacity} persone
                </span>
              </div>

              {/* Members */}
              <ul className="space-y-1.5">
                {crew.members.map((m) => {
                  const isDriver = m.user_id === driverId;
                  return (
                    <li
                      key={m.user_id}
                      className={`rounded-lg p-2 text-sm transition-colors ${
                        isDriver ? "bg-blue-50 border border-blue-200" : "bg-gray-50"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {m.has_car ? (
                          <button
                            onClick={() => {
                              if (m.max_passengers >= crew.members.length && maxPax >= crew.members.length) {
                                setOverrideDriver((prev) => ({ ...prev, [key]: m.user_id }));
                              }
                            }}
                            disabled={!isDriver && Math.min(maxPax, m.max_passengers) < crew.members.length}
                            title={
                              Math.min(maxPax, m.max_passengers) < crew.members.length
                                ? `Capienza insufficiente: ${Math.min(maxPax, m.max_passengers)} posti totali, guidatore compreso`
                                : `Scegli come guidatore · ${m.max_passengers} posti totali`
                            }
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                              isDriver ? "bg-blue-600 text-white" : "bg-gray-200 text-gray-400 hover:bg-blue-200"
                            }`}
                          >
                            G
                          </button>
                        ) : (
                          <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-gray-300 text-xs">🚶</div>
                        )}
                        <span className="flex-1 font-medium text-gray-800">{m.name}</span>
                        {m.has_car && (
                          <span className="text-[10px] text-gray-400" title="Posti totali, guidatore compreso">
                            {m.max_passengers} posti
                          </span>
                        )}
                        <span className="text-xs text-gray-400">G:{m.g_factor}%</span>
                        {m.is_driver_volunteer && !isDriver && (
                          <span className="text-xs text-emerald-600" title="Volontario">★</span>
                        )}
                        {m.late_departure && (
                          <span className="text-xs text-amber-500" title={`Uscita tardiva: ${m.late_departure}`}>⚠</span>
                        )}
                      </div>
                      {!isDriver && otherCrews.length > 0 && (
                        <select
                          aria-label={`Sposta ${m.name} in un altro equipaggio`}
                          title="Puoi modificare i gruppi prima di salvare un equipaggio del punto di partenza"
                          value=""
                          onChange={(event) => {
                            if (event.target.value) movePassenger(m.user_id, key, event.target.value);
                          }}
                          disabled={groupHasSavedCrew || saving !== null}
                          className="input mt-2 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="">Sposta in un altro equipaggio…</option>
                          {otherCrews.map((other) => {
                            const otherKey = crewKey(other);
                            const otherDriverId = overrideDriver[otherKey] ?? other.suggested_driver_id;
                            const otherDriver = other.members.find((member) => member.user_id === otherDriverId);
                            const otherCapacity = otherDriver
                              ? Math.min(maxPax, otherDriver.max_passengers)
                              : maxPax;
                            const capacityLabel = otherDriver
                              ? `${other.members.length}/${otherCapacity}${other.members.length >= otherCapacity ? " pieno" : ""}`
                              : `${other.members.length}/${maxPax} max · senza guidatore`;

                            return (
                              <option key={otherKey} value={otherKey}>
                                Equipaggio #{other.crew_index + 1} · {capacityLabel}
                              </option>
                            );
                          })}
                        </select>
                      )}
                    </li>
                  );
                })}
              </ul>

              {overCapacity && (
                <p role="alert" className="text-xs text-red-600">
                  Equipaggio oltre la capienza del guidatore ({crewCapacity} posti totali). Scegli un'auto più grande o sposta una persona.
                </p>
              )}

              {/* Footer */}
              <div className="pt-1 border-t border-gray-100 flex items-center justify-between gap-2">
                {isSaved ? (
                  <span className="text-xs text-green-600 font-medium flex items-center gap-1">✓ Equipaggio salvato</span>
                ) : (
                  <span className="text-xs text-gray-400">
                    {driverId ? `Guidatore: ${crew.members.find(m => m.user_id === driverId)?.name}` : "Nessun guidatore"}
                  </span>
                )}
                <button
                  onClick={() => handleSave(crew)}
                  disabled={saving === key || isSaved || overCapacity || !driverId}
                  className="btn-primary text-xs px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {saving === key ? "..." : isSaved ? "Salvato" : "Salva"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Info note */}
      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-blue-700 space-y-1">
        <p className="font-medium">Come funziona il suggerimento guidatore</p>
        <p className="text-xs text-blue-600">
          Il sistema suggerisce chi ha il <strong>Fattore G più basso</strong> (ha guidato meno in proporzione
          alle presenze). Clicca sulla <strong>G</strong> accanto a un membro per sovrascrivere.
          I volontari espliciti (★) hanno la precedenza sul calcolo automatico.
        </p>
        <p className="text-xs text-blue-600">
          Se ci sono più equipaggi dallo stesso punto, puoi spostare i passeggeri prima di salvare.
          I posti indicati includono il guidatore. Gli equipaggi oltre capienza vanno riequilibrati;
          dopo il primo salvataggio i trasferimenti sono bloccati.
        </p>
      </div>
    </div>
  );
}
