"use client";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/app/lib/store";
import { api, Availability, LocationInfo, LOCATION_COLORS, WorkSiteInfo, getToken } from "@/app/lib/api";
import { getWeekDates, weekLabel, DAYS_IT } from "@/app/lib/dates";
import AvailCell from "@/app/components/AvailCell";
import AvailModal from "@/app/components/AvailModal";

export default function Home() {
  const { user, loadMe } = useAuthStore();
  const router = useRouter();
  const [weekOffset, setWeekOffset] = useState(0);
  const [sede, setSede] = useState("ARC");
  const [availabilities, setAvailabilities] = useState<Availability[]>([]);
  const [locations, setLocations] = useState<LocationInfo[]>([]);
  const [workSites, setWorkSites] = useState<WorkSiteInfo[]>([]);
  const [users, setUsers] = useState<{ id: number; name: string; has_car: boolean; home_location: string | null }[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<{ open: boolean; date: string; dayIndex: number; userId?: number; userName?: string } | null>(null);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    loadMe().then(() => {
      if (!useAuthStore.getState().user) router.replace("/login");
    });
  }, [loadMe, router]);

  // Listen for sede change from Nav
  useEffect(() => {
    const handler = (e: Event) => setSede((e as CustomEvent).detail);
    window.addEventListener("sedeChange", handler);
    return () => window.removeEventListener("sedeChange", handler);
  }, []);

  const dates = getWeekDates(weekOffset);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [avails, userList, locationList, workSiteList] = await Promise.all([
        api.getAvailabilities(sede, dates[0], dates[4]),
        api.listUsers(sede),
        api.locations(),
        api.workSites(),
      ]);
      setAvailabilities(avails);
      setUsers(userList);
      setLocations(locationList);
      setWorkSites(workSiteList);
    } finally {
      setLoading(false);
    }
  }, [sede, dates[0], dates[4]]); // eslint-disable-line

  useEffect(() => { if (user) loadData(); }, [user, weekOffset, sede]); // eslint-disable-line

  if (!user) return null;

  // Build lookup: date -> userId -> Availability
  const lookup: Record<string, Record<number, Availability>> = {};
  for (const a of availabilities) {
    if (!lookup[a.date]) lookup[a.date] = {};
    lookup[a.date][a.user_id] = a;
  }

  const modalUserId = modal?.userId ?? user.id;
  const modalUser = users.find((u) => u.id === modalUserId);
  const existingForModal = modal
    ? (lookup[modal.date]?.[modalUserId] ?? null)
    : null;

  return (
    <div className="space-y-4">
      {/* Header controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setWeekOffset((w) => Math.max(0, w - 1))}
            disabled={weekOffset === 0}
            className="btn-secondary px-3 py-1.5 disabled:opacity-30"
          >‹</button>

          <div className="text-center">
            <div className="text-sm font-semibold text-gray-800">{weekLabel(weekOffset)}</div>
            <div className="flex justify-center gap-1 mt-1">
              {[0, 1, 2].map((i) => (
                <button
                  key={i}
                  onClick={() => setWeekOffset(i)}
                  className={`w-2 h-2 rounded-full transition-colors ${weekOffset === i ? "bg-blue-600" : "bg-gray-300"}`}
                />
              ))}
            </div>
          </div>

          <button
            onClick={() => setWeekOffset((w) => Math.min(2, w + 1))}
            disabled={weekOffset === 2}
            className="btn-secondary px-3 py-1.5 disabled:opacity-30"
          >›</button>
        </div>

        {!user.is_admin && (
          <button
            onClick={() => setModal({ open: true, date: dates[0], dayIndex: 0 })}
            className="btn-primary"
          >
            + Aggiungi disponibilità
          </button>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2">
        {locations.map((location) => {
          const c = LOCATION_COLORS[location.code] ?? {
            bg: "bg-gray-50", text: "text-gray-600", border: "border-gray-200",
          };
          return (
          <span key={location.code} className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full border text-xs ${c.bg} ${c.text} ${c.border}`}>
            <span className="w-2 h-2 rounded-full bg-current opacity-60" />
            {location.name}
          </span>
          );
        })}
        <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full border text-xs bg-gray-50 text-gray-600 border-gray-200">
          <strong>G</strong> = guidatore volontario
        </span>
        <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full border text-xs bg-amber-50 text-amber-700 border-amber-200">
          🟡 uscita tardiva
        </span>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="card py-12 text-center text-sm text-gray-400">Caricamento...</div>
      ) : (
        <div className="card overflow-x-auto p-2 md:p-5">
          <table className="w-full table-fixed md:min-w-[500px]">
            <colgroup>
              <col className="w-[72px] md:w-[100px]" />
              {dates.map((date) => <col key={date} />)}
            </colgroup>
            <thead>
              <tr>
                <th className="text-left text-[10px] md:text-xs text-gray-500 font-medium pb-3 pr-1 md:pr-4">Persona</th>
                {dates.map((d, i) => (
                  <th key={d} className="text-center text-[10px] md:text-xs text-gray-500 font-medium pb-3 px-0 md:px-1">
                    <div>{DAYS_IT[i]}</div>
                    <div className="text-gray-300 font-normal">{d.slice(8)}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {users.map((u) => (
                <tr key={u.id} className={u.id === user.id ? "bg-blue-50/40" : ""}>
                  <td className="py-2 pr-1 md:pr-4">
                    <div className="flex min-w-0 items-center gap-0.5 md:gap-1.5">
                      <span className="text-[10px] md:text-sm font-medium text-gray-900 truncate max-w-[55px] md:max-w-[90px]">{u.name}</span>
                      {!u.has_car && <span title="Non possiede auto" className="text-gray-300 text-xs">🚶</span>}
                      {u.id === user.id && <span className="text-[9px] md:text-xs text-blue-500">(tu)</span>}
                    </div>
                  </td>
                  {dates.map((d, di) => {
                    const avail = lookup[d]?.[u.id];
                    const canEdit = user.is_admin || u.id === user.id;
                    return (
                      <td key={d} className="py-2 px-0 md:px-1 text-center">
                        <AvailCell
                          compact
                          locationCode={avail?.location_code}
                          locationName={locations.find((location) => location.code === avail?.location_code)?.name}
                          isDriver={avail?.is_driver_volunteer}
                          lateDeparture={avail?.late_departure}
                          isCurrentUser={canEdit}
                          onClick={canEdit ? () => setModal({ open: true, date: d, dayIndex: di, userId: u.id, userName: u.name }) : undefined}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-gray-400">
        {user.is_admin
          ? "Modalità amministratore: puoi verificare le disponibilità e gli equipaggi, ma non partecipi alla pianificazione."
          : "Clicca sulle celle della tua riga per modificare la disponibilità. Le celle degli altri utenti sono in sola lettura."}
      </p>

      {/* Modal */}
      {modal && (
        <AvailModal
          open={modal.open}
          onClose={() => setModal(null)}
          onSaved={loadData}
          workSite={sede}
          workSiteName={workSites.find((site) => site.code === sede)?.name}
          date={modal.date}
          dayIndex={modal.dayIndex}
          existing={existingForModal}
          locations={locations}
          preferredLocation={modalUserId === user.id ? user.home_location : modalUser?.home_location}
          hasCarUser={user.is_admin ? Boolean(modalUser?.has_car) : user.has_car}
          targetUserId={user.is_admin ? modal.userId : undefined}
          targetUserName={user.is_admin ? modal.userName : undefined}
        />
      )}
    </div>
  );
}
