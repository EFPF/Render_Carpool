"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/app/lib/store";
import { api, UserStats } from "@/app/lib/api";

export default function FattoreGPage() {
  const { user, loadMe } = useAuthStore();
  const router = useRouter();
  const [stats, setStats] = useState<UserStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [workSite, setWorkSite] = useState("ARC");

  useEffect(() => {
    loadMe().then(() => {
      if (!useAuthStore.getState().user) router.push("/login");
    });
  }, [loadMe, router]);

  useEffect(() => {
    const handler = (e: Event) => setWorkSite((e as CustomEvent).detail);
    window.addEventListener("sedeChange", handler);
    return () => window.removeEventListener("sedeChange", handler);
  }, []);

  useEffect(() => {
    if (user) {
      setLoading(true);
      api.gFactors(workSite).then((s) => { setStats(s); setLoading(false); });
    }
  }, [user, workSite]);

  if (!user) return null;

  const maxG = Math.max(...stats.map((s) => s.g_factor), 1);
  const nextDriver = stats.filter((s) => s.has_car)[0];
  const gColors = (value: number) => ({
    bar: value < 20 ? "bg-green-400" : value < 50 ? "bg-blue-400" : value < 75 ? "bg-amber-400" : "bg-red-400",
    text: value < 20 ? "text-green-600" : value < 50 ? "text-blue-600" : value < 75 ? "text-amber-600" : "text-red-600",
  });

  return (
    <div className="space-y-4">
      <div className="card">
        <p className="section-title">Fattore G — Equità alla guida</p>

        {/* Formula explanation */}
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-xl p-4 mb-5 text-sm space-y-2">
          <p className="font-semibold text-blue-800">📐 Come si calcola il Fattore G</p>
          <div className="bg-white rounded-lg px-4 py-2 border border-blue-100 font-mono text-blue-700 text-xs">
            G = (Σ peso_i) / giorni_disponibili × 100
          </div>
          <ul className="text-xs text-blue-700 space-y-1 list-disc list-inside">
            <li>Ogni guida ha un <strong>peso proporzionale alla dimensione dell&apos;equipaggio</strong>: 5 pax → 1.0×, 4 pax → 0.8×, 3 pax → 0.6×, 2 pax → 0.4×</li>
            <li>Chi guida un&apos;auto piena &quot;consuma&quot; più fattore G di chi guida da solo</li>
            <li>Il sistema suggerisce come guidatore chi ha il <strong>G più basso</strong> nell&apos;equipaggio (ha guidato meno in proporzione)</li>
            <li>Chi non possiede auto non è mai proposto come guidatore</li>
          </ul>
        </div>

        {loading && <div className="py-8 text-center text-gray-400 text-sm">Caricamento...</div>}

        {!loading && nextDriver && (
          <div className="mb-4 bg-green-50 border border-green-200 rounded-xl p-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-green-600 text-white flex items-center justify-center font-bold text-sm">G</div>
            <div>
              <p className="text-sm font-semibold text-green-800">Prossimo guidatore suggerito</p>
              <p className="text-xs text-green-600">{nextDriver.name} — Fattore G: {nextDriver.g_factor}%</p>
            </div>
          </div>
        )}

        {!loading && (
          <div className="md:hidden space-y-2">
            {stats.map((s, i) => {
              const barW = maxG > 0 ? (s.g_factor / maxG) * 100 : 0;
              const colors = gColors(s.g_factor);
              const isMe = s.user_id === user.id;
              return (
                <article key={s.user_id} className={`rounded-xl border p-3 ${isMe ? "border-blue-200 bg-blue-50/50" : "border-gray-100 bg-gray-50"}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-gray-800">
                        <span className="mr-1.5 text-xs text-gray-400">#{i + 1}</span>
                        {s.name}
                        {isMe && <span className="ml-1 text-xs text-blue-500">(tu)</span>}
                      </p>
                      <p className="mt-0.5 text-xs text-gray-500">{s.has_car ? "🚗 Possiede un'auto" : "🚶 Non possiede un'auto"}</p>
                    </div>
                    <span className={`shrink-0 text-sm font-semibold ${colors.text}`}>{s.g_factor}%</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
                    <div className={`h-full rounded-full transition-all ${colors.bar}`} style={{ width: `${barW}%` }} />
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-gray-200 pt-2 text-center">
                    <div>
                      <dt className="text-[10px] text-gray-500">Guidato</dt>
                      <dd className="text-sm font-medium text-gray-800">{s.times_driven}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] text-gray-500">Presenze</dt>
                      <dd className="text-sm font-medium text-gray-800">{s.times_available}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] text-gray-500">Peso tot.</dt>
                      <dd className="text-sm font-medium text-gray-800">{s.weighted_drives.toFixed(1)}</dd>
                    </div>
                  </dl>
                </article>
              );
            })}
          </div>
        )}

        {/* Table */}
        {!loading && (
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-gray-400 font-medium border-b border-gray-100">
                  <th className="pb-2 pr-4">Persona</th>
                  <th className="pb-2 pr-4 text-center">Guidato</th>
                  <th className="pb-2 pr-4 text-center">Presenze</th>
                  <th className="pb-2 pr-4 text-center">Peso tot.</th>
                  <th className="pb-2 min-w-[140px]">Fattore G</th>
                  <th className="pb-2 text-center">Auto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {stats.map((s, i) => {
                  const barW = maxG > 0 ? (s.g_factor / maxG) * 100 : 0;
                  const isMe = s.user_id === user.id;
                  const colors = gColors(s.g_factor);
                  return (
                    <tr key={s.user_id} className={isMe ? "bg-blue-50/50" : ""}>
                      <td className="py-3 pr-4 font-medium text-gray-800">
                        <span className="text-xs text-gray-400 mr-1.5">#{i + 1}</span>
                        {s.name}
                        {isMe && <span className="ml-1 text-xs text-blue-500">(tu)</span>}
                      </td>
                      <td className="py-3 pr-4 text-center text-gray-700">{s.times_driven}</td>
                      <td className="py-3 pr-4 text-center text-gray-700">{s.times_available}</td>
                      <td className="py-3 pr-4 text-center text-gray-500 text-xs">{s.weighted_drives.toFixed(1)}</td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full transition-all ${colors.bar}`} style={{ width: `${barW}%` }} />
                          </div>
                          <span className={`text-xs font-semibold w-10 text-right ${colors.text}`}>{s.g_factor}%</span>
                        </div>
                      </td>
                      <td className="py-3 text-center">
                        {s.has_car
                          ? <span className="text-green-500 text-base">🚗</span>
                          : <span className="text-gray-300 text-base" title="No auto">🚶</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
