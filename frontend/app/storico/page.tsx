"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/app/lib/store";
import { api, LocationInfo, LOCATION_COLORS, WorkSiteInfo } from "@/app/lib/api";
import { formatDate } from "@/app/lib/dates";

interface HistoryEntry {
  id: number;
  date: string;
  location_code: string;
  work_site_code: string;
  members: { user_id: number; name: string; is_driver: boolean }[];
  saved_at: string;
}

export default function StoricoPage() {
  const { user, loadMe } = useAuthStore();
  const router = useRouter();
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [locations, setLocations] = useState<LocationInfo[]>([]);
  const [workSites, setWorkSites] = useState<WorkSiteInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterSede, setFilterSede] = useState("");

  useEffect(() => {
    loadMe().then(() => {
      if (!useAuthStore.getState().user) router.push("/login");
    });
  }, [loadMe, router]);

  useEffect(() => {
    const handler = (e: Event) => setFilterSede((e as CustomEvent).detail);
    window.addEventListener("sedeChange", handler);
    return () => window.removeEventListener("sedeChange", handler);
  }, []);

  useEffect(() => {
    if (user) {
      Promise.all([api.crewHistory(filterSede || undefined), api.locations(), api.workSites()]).then(([data, locationList, workSiteList]) => {
        setHistory(data as HistoryEntry[]);
        setLocations(locationList);
        setWorkSites(workSiteList);
        setLoading(false);
      });
    }
  }, [user, filterSede]);

  if (!user) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-lg font-semibold text-gray-900">Storico equipaggi</h1>
        <select value={filterSede} onChange={(e) => setFilterSede(e.target.value)} className="input w-auto text-sm">
          <option value="">Tutte le sedi</option>
          {workSites.map((site) => <option key={site.code} value={site.code}>{site.name}</option>)}
        </select>
      </div>

      {loading && <div className="card py-12 text-center text-gray-400 text-sm">Caricamento...</div>}

      {!loading && history.length === 0 && (
        <div className="card py-12 text-center">
          <p className="text-gray-400 text-sm">Nessun equipaggio salvato</p>
          <p className="text-xs text-gray-300 mt-1">Gli equipaggi appaiono qui dopo essere stati confermati nella pagina Equipaggi</p>
        </div>
      )}

      <div className="space-y-3">
        {history.map((entry) => {
          const location = locations.find((item) => item.code === entry.location_code);
          const c = {
            ...(LOCATION_COLORS[entry.location_code] ?? { bg: "bg-gray-100", text: "text-gray-700", border: "border-gray-200", label: entry.location_code }),
            label: location?.name ?? LOCATION_COLORS[entry.location_code]?.label ?? entry.location_code,
          };
          const workSiteName = workSites.find((site) => site.code === entry.work_site_code)?.name ?? entry.work_site_code;
          const driver = entry.members.find((m) => m.is_driver);
          return (
            <div key={entry.id} className="card">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                  <span className={`text-xs px-2.5 py-1 rounded-full border font-medium ${c.bg} ${c.text} ${c.border}`}>{c.label}</span>
                  <div>
                    <p className="text-sm font-semibold text-gray-800">{formatDate(entry.date)}</p>
                    <p className="text-xs text-gray-400">Sede {workSiteName} · Salvato {new Date(entry.saved_at).toLocaleDateString("it-IT")}</p>
                  </div>
                </div>
                {driver && (
                  <div className="flex items-center gap-1.5 bg-blue-50 border border-blue-100 rounded-lg px-2.5 py-1">
                    <span className="text-xs font-bold text-blue-700">G</span>
                    <span className="text-xs text-blue-700">{driver.name}</span>
                  </div>
                )}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {entry.members.map((m) => (
                  <span
                    key={m.user_id}
                    className={`text-xs px-2.5 py-1 rounded-full ${m.is_driver ? "bg-blue-100 text-blue-800 border border-blue-200 font-medium" : "bg-gray-100 text-gray-600"}`}
                  >
                    {m.is_driver && "🚗 "}{m.name}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
