"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/app/lib/store";
import { api, LOCATION_COLORS, LocationInfo, WorkSiteInfo } from "@/app/lib/api";

export default function ImpostazioniPage() {
  const { user, loadMe } = useAuthStore();
  const router = useRouter();
  const [name, setName] = useState("");
  const [hasCar, setHasCar] = useState(true);
  const [maxPax, setMaxPax] = useState(5);
  const [homeLoc, setHomeLoc] = useState("VB");
  const [defaultWorkSite, setDefaultWorkSite] = useState("ARC");
  const [locations, setLocations] = useState<LocationInfo[]>([]);
  const [newLocationCode, setNewLocationCode] = useState("");
  const [newLocationName, setNewLocationName] = useState("");
  const [locationNames, setLocationNames] = useState<Record<string, string>>({});
  const [workSites, setWorkSites] = useState<WorkSiteInfo[]>([]);
  const [newWorkSiteCode, setNewWorkSiteCode] = useState("");
  const [newWorkSiteName, setNewWorkSiteName] = useState("");
  const [workSiteNames, setWorkSiteNames] = useState<Record<string, string>>({});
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
      setDefaultWorkSite(u.default_work_site ?? "ARC");
    });
    api.locations().then((items) => {
      setLocations(items);
    }).catch((e: unknown) => setError((e as Error).message));
    api.workSites().then((items) => {
      setWorkSites(items);
    }).catch((e: unknown) => setError((e as Error).message));
  }, [loadMe, router]);

  if (!user) return null;

  const handleSave = async () => {
    setSaving(true); setError(""); setSaved(false);
    try {
      await api.updateMe({
        name,
        has_car: hasCar,
        max_passengers: maxPax,
        home_location: homeLoc,
        default_work_site: defaultWorkSite,
      });
      await loadMe();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleAddLocation = async () => {
    setError("");
    try {
      const location = await api.createLocation({
        code: newLocationCode.trim().toUpperCase(),
        name: newLocationName.trim(),
      });
      setLocations((current) => [...current, location].sort((a, b) => a.name.localeCompare(b.name)));
      setNewLocationCode("");
      setNewLocationName("");
    } catch (e: unknown) {
      setError((e as Error).message);
    }
  };

  const handleRenameLocation = async (location: LocationInfo) => {
    const name = (locationNames[location.code] ?? location.name).trim();
    setError("");
    try {
      const updated = await api.renameLocation(location.code, name);
      setLocations((current) =>
        current.map((item) => item.code === updated.code ? updated : item)
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
      setLocationNames((current) => {
        const next = { ...current };
        delete next[location.code];
        return next;
      });
    } catch (e: unknown) {
      setError((e as Error).message);
    }
  };

  const handleAddWorkSite = async () => {
    setError("");
    try {
      const workSite = await api.createWorkSite({
        code: newWorkSiteCode.trim().toUpperCase(),
        name: newWorkSiteName.trim(),
      });
      setWorkSites((current) => [...current, workSite].sort((a, b) => a.name.localeCompare(b.name)));
      setNewWorkSiteCode("");
      setNewWorkSiteName("");
      window.dispatchEvent(new Event("workSitesChanged"));
    } catch (e: unknown) {
      setError((e as Error).message);
    }
  };

  const handleRenameWorkSite = async (workSite: WorkSiteInfo) => {
    const name = (workSiteNames[workSite.code] ?? workSite.name).trim();
    setError("");
    try {
      const updated = await api.renameWorkSite(workSite.code, name);
      setWorkSites((current) =>
        current.map((item) => item.code === updated.code ? updated : item)
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
      setWorkSiteNames((current) => {
        const next = { ...current };
        delete next[workSite.code];
        return next;
      });
      window.dispatchEvent(new Event("workSitesChanged"));
    } catch (e: unknown) {
      setError((e as Error).message);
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
            <label className="label">Posti totali auto (guidatore compreso)</label>
            <div className="flex gap-2">
              {[4, 5].map((n) => (
                <button
                  key={n}
                  onClick={() => setMaxPax(n)}
                  className={`flex-1 py-2 rounded-xl border text-sm font-medium transition-colors ${
                    maxPax === n ? "bg-blue-600 text-white border-blue-600" : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
                  }`}
                >
                  {n} posti
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="label">Luogo di partenza abituale</label>
          <div className="grid grid-cols-3 gap-2">
            {locations.map((location) => {
              const c = LOCATION_COLORS[location.code] ?? {
                bg: "bg-gray-100", text: "text-gray-700", border: "border-gray-300",
              };
              return (
              <button
                key={location.code}
                onClick={() => setHomeLoc(location.code)}
                className={`py-2 rounded-xl border text-xs font-medium transition-all ${
                  homeLoc === location.code
                    ? `${c.bg} ${c.text} ${c.border} ring-2 ring-offset-1 ring-current`
                    : "bg-gray-50 text-gray-500 border-gray-200 hover:border-gray-300"
                }`}
              >
                {location.name}
              </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="label" htmlFor="default-work-site">Luogo di arrivo predefinito</label>
          <select
            id="default-work-site"
            className="input"
            value={defaultWorkSite}
            onChange={(e) => setDefaultWorkSite(e.target.value)}
          >
            {workSites.map((site) => <option key={site.code} value={site.code}>{site.name}</option>)}
          </select>
          <p className="mt-1 text-xs text-gray-400">Destinazione predefinita selezionata automaticamente all&apos;accesso.</p>
        </div>
      </div>

      {user.is_admin && (
        <div className="card space-y-4">
          <p className="section-title">Gestione luoghi di partenza</p>
          <div className="space-y-2">
            {locations.map((location) => (
              <div key={location.code} className="flex items-center gap-2">
                <span className="w-12 shrink-0 text-xs font-semibold text-gray-500">{location.code}</span>
                <input
                  className="input min-w-0 flex-1"
                  aria-label={`Nome luogo ${location.code}`}
                  value={locationNames[location.code] ?? location.name}
                  onChange={(e) => setLocationNames((current) => ({ ...current, [location.code]: e.target.value }))}
                />
                <button
                  onClick={() => handleRenameLocation(location)}
                  disabled={!locationNames[location.code]?.trim() || locationNames[location.code] === location.name}
                  className="btn-secondary shrink-0 px-3 py-2 text-xs disabled:opacity-40"
                >
                  Rinomina
                </button>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              className="input"
              placeholder="Codice (es. PA)"
              aria-label="Codice nuovo luogo"
              pattern="[A-Za-z0-9]{2,10}"
              maxLength={10}
              value={newLocationCode}
              onChange={(e) => setNewLocationCode(e.target.value.toUpperCase())}
            />
            <input
              className="input"
              placeholder="Nome del luogo"
              aria-label="Nome nuovo luogo"
              maxLength={80}
              value={newLocationName}
              onChange={(e) => setNewLocationName(e.target.value)}
            />
          </div>
          <button
            onClick={handleAddLocation}
            disabled={!/^[A-Z0-9]{2,10}$/.test(newLocationCode.trim()) || !newLocationName.trim()}
            className="btn-primary w-full py-2 disabled:opacity-40"
          >
            Aggiungi luogo
          </button>
          <p className="text-xs text-gray-400">Il codice deve contenere da 2 a 10 lettere o numeri e non può essere modificato.</p>
        </div>
      )}

      <div className="card space-y-4">
        <p className="section-title">Sedi di lavoro / arrivo</p>
        {user.is_admin ? (
          <>
            <div className="space-y-2">
              {workSites.map((workSite) => (
                <div key={workSite.code} className="flex items-center gap-2">
                  <span className="w-12 shrink-0 text-xs font-semibold text-gray-500">{workSite.code}</span>
                  <input
                    className="input min-w-0 flex-1"
                    aria-label={`Nome sede ${workSite.code}`}
                    value={workSiteNames[workSite.code] ?? workSite.name}
                    onChange={(e) => setWorkSiteNames((current) => ({ ...current, [workSite.code]: e.target.value }))}
                  />
                  <button
                    onClick={() => handleRenameWorkSite(workSite)}
                    disabled={!workSiteNames[workSite.code]?.trim() || workSiteNames[workSite.code] === workSite.name}
                    className="btn-secondary shrink-0 px-3 py-2 text-xs disabled:opacity-40"
                  >
                    Rinomina
                  </button>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                className="input"
                placeholder="Codice (es. PD)"
                aria-label="Codice nuova sede"
                pattern="[A-Za-z0-9]{2,10}"
                maxLength={10}
                value={newWorkSiteCode}
                onChange={(e) => setNewWorkSiteCode(e.target.value.toUpperCase())}
              />
              <input
                className="input"
                placeholder="Nome della sede"
                aria-label="Nome nuova sede"
                maxLength={80}
                value={newWorkSiteName}
                onChange={(e) => setNewWorkSiteName(e.target.value)}
              />
            </div>
            <button
              onClick={handleAddWorkSite}
              disabled={!/^[A-Z0-9]{2,10}$/.test(newWorkSiteCode.trim()) || !newWorkSiteName.trim()}
              className="btn-primary w-full py-2 disabled:opacity-40"
            >
              Aggiungi sede
            </button>
            <p className="text-xs text-gray-400">Le sedi aggiunte compariranno nel selettore di arrivo. Il codice non può essere modificato.</p>
          </>
        ) : (
          <div className="flex flex-wrap gap-2">
            {workSites.map((site) => (
              <span key={site.code} className="bg-gray-100 text-gray-700 rounded-xl px-4 py-2 text-sm font-medium">{site.name}</span>
            ))}
          </div>
        )}
      </div>

      {error && <p className="text-red-500 text-sm">{error}</p>}
      {saved && <p className="text-green-600 text-sm">✓ Profilo aggiornato</p>}

      <button onClick={handleSave} disabled={saving} className="btn-primary w-full py-3">
        {saving ? "Salvataggio..." : "Salva modifiche"}
      </button>
    </div>
  );
}
