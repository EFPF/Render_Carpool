"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/app/lib/store";
import { api, LOCATION_COLORS } from "@/app/lib/api";

export default function ImpostazioniPage() {
  const { user, loadMe } = useAuthStore();
  const router = useRouter();
  const [name, setName] = useState("");
  const [hasCar, setHasCar] = useState(true);
  const [maxPax, setMaxPax] = useState(5);
  const [homeLoc, setHomeLoc] = useState("VB");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    loadMe().then(() => {
      const u = useAuthStore.getState().user;
      if (!u) { router.push("/login"); return; }
      setName(u.name);
      setHasCar(u.has_car);
      setMaxPax(u.max_passengers);
      setHomeLoc(u.home_location ?? "VB");
    });
  }, [loadMe, router]);

  if (!user) return null;

  const handleSave = async () => {
    setSaving(true); setError(""); setSaved(false);
    try {
      await api.updateMe({ name, has_car: hasCar, max_passengers: maxPax, home_location: homeLoc });
      await loadMe();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-lg space-y-4">
      <h1 className="text-lg font-semibold text-gray-900">Profilo e impostazioni</h1>

      <div className="card space-y-4">
        <p className="section-title">Dati personali</p>

        <div>
          <label className="label">Nome visualizzato</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>

        <div>
          <label className="label">Email</label>
          <input className="input bg-gray-50 cursor-not-allowed" value={user.email} disabled />
        </div>
      </div>

      <div className="card space-y-4">
        <p className="section-title">Preferenze car-sharing</p>

        <label className="flex items-center gap-3 cursor-pointer">
          <div onClick={() => setHasCar(!hasCar)} className={`w-11 h-6 rounded-full transition-colors ${hasCar ? "bg-blue-600" : "bg-gray-200"}`}>
            <div className={`w-5 h-5 bg-white rounded-full shadow mt-0.5 transition-transform ${hasCar ? "translate-x-5" : "translate-x-0.5"}`} />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-800">Possiedo un&apos;auto</p>
            <p className="text-xs text-gray-400">{hasCar ? "Puoi essere proposto come guidatore" : "Non sarai mai proposto come guidatore"}</p>
          </div>
        </label>

        {hasCar && (
          <div>
            <label className="label">Capienza massima auto</label>
            <div className="flex gap-2">
              {[4, 5].map((n) => (
                <button
                  key={n}
                  onClick={() => setMaxPax(n)}
                  className={`flex-1 py-2 rounded-xl border text-sm font-medium transition-colors ${
                    maxPax === n ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
                  }`}
                >
                  {n} persone
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="label">Luogo di partenza abituale</label>
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(LOCATION_COLORS).map(([code, c]) => (
              <button
                key={code}
                onClick={() => setHomeLoc(code)}
                className={`py-2 rounded-xl border text-xs font-medium transition-all ${
                  homeLoc === code
                    ? `${c.bg} ${c.text} ${c.border} ring-2 ring-offset-1 ring-current`
                    : "bg-gray-50 text-gray-500 border-gray-200 hover:border-gray-300"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card space-y-2">
        <p className="section-title">Sedi di lavoro</p>
        <div className="flex gap-3">
          {["ARC — Arcugnano", "TRI — Trissino"].map((s) => (
            <span key={s} className="bg-gray-100 text-gray-700 rounded-xl px-4 py-2 text-sm font-medium">{s}</span>
          ))}
        </div>
        <p className="text-xs text-gray-400 mt-1">Per aggiungere nuove sedi contatta l&apos;amministratore</p>
      </div>

      {error && <p className="text-red-500 text-sm">{error}</p>}
      {saved && <p className="text-green-600 text-sm">✓ Profilo aggiornato</p>}

      <button onClick={handleSave} disabled={saving} className="btn-primary w-full py-3">
        {saving ? "Salvataggio..." : "Salva modifiche"}
      </button>
    </div>
  );
}
