"use client";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, AdminAuditEntry, LocationInfo, User, WorkSiteInfo } from "@/app/lib/api";
import { useAuthStore } from "@/app/lib/store";

type CarpoolForm = {
  has_car: boolean;
  max_passengers: number;
  home_location: string;
  default_work_site: string;
};

const emptyCarpoolForm: CarpoolForm = {
  has_car: true,
  max_passengers: 5,
  home_location: "",
  default_work_site: "",
};

function valueLabel(value: unknown, locations: LocationInfo[], workSites: WorkSiteInfo[]) {
  if (typeof value === "boolean") return value ? "Sì" : "No";
  if (value === null || value === undefined || value === "") return "Non impostato";
  const code = String(value);
  return locations.find((item) => item.code === code)?.name
    ?? workSites.find((item) => item.code === code)?.name
    ?? code;
}

const fieldLabels: Record<string, string> = {
  has_car: "Possiede un'auto",
  max_passengers: "Capienza auto",
  home_location: "Partenza abituale",
  default_work_site: "Destinazione predefinita",
  must_change_password: "Cambio password richiesto",
  is_active: "Account attivo",
};

const actionLabels: Record<string, string> = {
  user_created: "Utente creato",
  carpool_settings_updated: "Dati carpool modificati",
  password_reset: "Password reimpostata",
  user_deactivated: "Account disattivato",
  user_reactivated: "Account riattivato",
};

export default function UsersPage() {
  const { user, loadMe } = useAuthStore();
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [locations, setLocations] = useState<LocationInfo[]>([]);
  const [workSites, setWorkSites] = useState<WorkSiteInfo[]>([]);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [form, setForm] = useState<CarpoolForm>(emptyCarpoolForm);
  const [creating, setCreating] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createEmail, setCreateEmail] = useState("");
  const [createPassword, setCreatePassword] = useState("");
  const [createForm, setCreateForm] = useState<CarpoolForm>(emptyCarpoolForm);
  const [saving, setSaving] = useState(false);
  const [busyUserId, setBusyUserId] = useState<number | null>(null);
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [auditUserId, setAuditUserId] = useState<number | null>(null);
  const [auditEntries, setAuditEntries] = useState<AdminAuditEntry[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => { void loadMe(); }, [loadMe]);

  useEffect(() => {
    if (!user) return;
    if (!user.is_admin) {
      router.replace("/");
      return;
    }
    Promise.all([api.adminUsers(), api.locations(), api.workSites()])
      .then(([listedUsers, listedLocations, listedWorkSites]) => {
        setUsers(listedUsers);
        setLocations(listedLocations);
        setWorkSites(listedWorkSites);
        setCreateForm((current) => ({
          ...current,
          home_location: current.home_location || listedLocations[0]?.code || "",
          default_work_site: current.default_work_site || listedWorkSites[0]?.code || "",
        }));
      })
      .catch((e: unknown) => setError((e as Error).message));
  }, [router, user]);

  const filteredUsers = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return users.filter((item) =>
      !normalizedQuery
      || item.name.toLocaleLowerCase().includes(normalizedQuery)
      || item.email.toLocaleLowerCase().includes(normalizedQuery),
    );
  }, [query, users]);
  const activeUsers = filteredUsers.filter((item) => item.is_active);
  const inactiveUsers = filteredUsers.filter((item) => !item.is_active);

  const selectedUser = users.find((item) => item.id === selectedId) ?? null;

  const beginEdit = (target: User) => {
    setSelectedId(target.id);
    setForm({
      has_car: target.has_car,
      max_passengers: target.max_passengers,
      home_location: target.home_location ?? "",
      default_work_site: target.default_work_site ?? "",
    });
    setNotice("");
    setError("");
  };

  const saveCarpoolSettings = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedUser) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await api.updateAdminUser(selectedUser.id, {
        ...form,
        home_location: form.home_location || null,
        default_work_site: form.default_work_site || null,
      });
      setUsers((current) => current.map((item) => item.id === updated.id ? updated : item));
      if (auditUserId === updated.id) await loadAudit(updated.id);
      setNotice("Dati aggiornati. La modifica è stata registrata nello storico.");
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const resetPassword = async (target: User) => {
    if (!window.confirm(`Reimpostare la password di ${target.name}? Le sessioni attive verranno invalidate.`)) return;
    setBusyUserId(target.id);
    setTemporaryPassword("");
    setError("");
    setNotice("");
    try {
      const result = await api.resetUserPassword(target.id);
      setTemporaryPassword(result.temporary_password);
      setSelectedId(target.id);
      setNotice("Comunica questa password temporanea all'utente: dovrà cambiarla al prossimo accesso.");
      await loadAudit(target.id);
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setBusyUserId(null);
    }
  };

  const deactivateUser = async (target: User) => {
    if (!window.confirm(`Disattivare l'account di ${target.name}? Lo storico verrà conservato.`)) return;
    setBusyUserId(target.id);
    setError("");
    setNotice("");
    try {
      const updated = await api.deactivateUser(target.id);
      setUsers((current) => current.map((item) => item.id === updated.id ? updated : item));
      if (auditUserId === target.id) await loadAudit(target.id);
      setNotice(`Account di ${target.name} disattivato.`);
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setBusyUserId(null);
    }
  };

  const activateUser = async (target: User) => {
    setBusyUserId(target.id);
    setError("");
    setNotice("");
    try {
      const updated = await api.activateUser(target.id);
      setUsers((current) => current.map((item) => item.id === updated.id ? updated : item));
      if (auditUserId === target.id) await loadAudit(target.id);
      setNotice(`Account di ${target.name} riattivato. Dovrà accedere nuovamente.`);
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setBusyUserId(null);
    }
  };

  const loadAudit = async (targetId: number) => {
    setAuditUserId(targetId);
    setError("");
    try {
      setAuditEntries(await api.userAudit(targetId));
    } catch (e: unknown) {
      setError((e as Error).message);
    }
  };

  const createUser = async (event: FormEvent) => {
    event.preventDefault();
    setCreating(true);
    setError("");
    setNotice("");
    try {
      const created = await api.createUser({
        name: createName.trim(),
        email: createEmail.trim(),
        password: createPassword,
        has_car: createForm.has_car,
        max_passengers: createForm.max_passengers,
        home_location: createForm.home_location || null,
        default_work_site: createForm.default_work_site || null,
      });
      setUsers((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name)));
      setCreateName("");
      setCreateEmail("");
      setCreatePassword("");
      setNotice("Utente creato. La password iniziale dovrà essere cambiata al primo accesso.");
    } catch (e: unknown) {
      setError((e as Error).message);
    } finally {
      setCreating(false);
    }
  };

  const renderUserRow = (target: User) => (
    <div key={target.id} className="flex flex-wrap items-center gap-2 py-3">
      <div className="min-w-48 flex-1">
        <p className="text-sm font-medium text-gray-800">{target.name}</p>
        <p className="text-xs text-gray-500">{target.email}</p>
        <p className="text-xs text-gray-500">
          {target.default_work_site
            ? workSites.find((site) => site.code === target.default_work_site)?.name ?? target.default_work_site
            : "Nessuna destinazione"}
          {" · "}
          {target.home_location
            ? locations.find((location) => location.code === target.home_location)?.name ?? target.home_location
            : "Nessuna partenza"}
          {!target.is_active && <span className="ml-2 text-amber-700">Disattivato</span>}
        </p>
      </div>
      <button className="btn-secondary px-3 py-2 text-xs" onClick={() => beginEdit(target)}>Modifica</button>
      <button className="btn-secondary px-3 py-2 text-xs" onClick={() => void loadAudit(target.id)}>Storico</button>
      <button
        className="btn-secondary px-3 py-2 text-xs"
        onClick={() => void resetPassword(target)}
        disabled={!target.is_active || busyUserId === target.id}
      >
        {busyUserId === target.id ? "Attendi..." : "Reset password"}
      </button>
      {target.is_active ? (
        <button
          className="rounded-lg border border-red-200 px-3 py-2 text-xs text-red-600 hover:bg-red-50"
          onClick={() => void deactivateUser(target)}
          disabled={busyUserId === target.id}
        >
          Disattiva
        </button>
      ) : (
        <button
          className="rounded-lg border border-green-200 px-3 py-2 text-xs text-green-700 hover:bg-green-50"
          onClick={() => void activateUser(target)}
          disabled={busyUserId === target.id}
        >
          {busyUserId === target.id ? "Attendi..." : "Riattiva"}
        </button>
      )}
    </div>
  );

  if (!user?.is_admin) return null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">Gestione utenti</h1>
        <p className="mt-1 text-sm text-gray-500">Modifica le preferenze carpool e consulta lo storico delle operazioni amministrative.</p>
      </div>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {notice && <p role="status" className="text-sm text-green-700">{notice}</p>}

      {temporaryPassword && (
        <div className="card space-y-2 border border-amber-300 bg-amber-50">
          <p className="text-sm font-medium text-amber-900">Password temporanea — mostrata solo ora</p>
          <code className="block select-all rounded bg-white p-3 text-base font-semibold text-gray-900">{temporaryPassword}</code>
          <button
            className="btn-secondary"
            onClick={() => { setTemporaryPassword(""); setNotice(""); }}
          >
            Ho comunicato la password, nascondi
          </button>
        </div>
      )}

      <details className="card">
        <summary className="cursor-pointer text-sm font-medium text-gray-800">Aggiungi utente</summary>
        <form className="mt-4 space-y-3" onSubmit={createUser}>
          <input className="input" placeholder="Nome" aria-label="Nome nuovo utente" required value={createName} onChange={(event) => setCreateName(event.target.value)} />
          <input className="input" type="email" placeholder="Email" aria-label="Email nuovo utente" required value={createEmail} onChange={(event) => setCreateEmail(event.target.value)} />
          <input className="input" type="password" placeholder="Password iniziale" aria-label="Password iniziale nuovo utente" required minLength={8} value={createPassword} onChange={(event) => setCreatePassword(event.target.value)} />
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={createForm.has_car} onChange={(event) => setCreateForm((current) => ({ ...current, has_car: event.target.checked }))} />
            Possiede un&apos;auto
          </label>
          <select className="input" aria-label="Posti totali auto, guidatore compreso, nuovo utente" value={createForm.max_passengers} onChange={(event) => setCreateForm((current) => ({ ...current, max_passengers: Number(event.target.value) }))} disabled={!createForm.has_car}>
            <option value={4}>4 posti (guidatore compreso)</option>
            <option value={5}>5 posti (guidatore compreso)</option>
          </select>
          <select className="input" aria-label="Luogo abituale nuovo utente" value={createForm.home_location} onChange={(event) => setCreateForm((current) => ({ ...current, home_location: event.target.value }))}>
            <option value="">Nessun luogo preferito</option>
            {locations.map((location) => <option key={location.code} value={location.code}>{location.name}</option>)}
          </select>
          <select className="input" aria-label="Destinazione predefinita nuovo utente" value={createForm.default_work_site} onChange={(event) => setCreateForm((current) => ({ ...current, default_work_site: event.target.value }))}>
            <option value="">Nessuna destinazione predefinita</option>
            {workSites.map((site) => <option key={site.code} value={site.code}>{site.name}</option>)}
          </select>
          <button className="btn-primary w-full py-2" disabled={creating}>
            {creating ? "Creazione..." : "Crea utente"}
          </button>
          <p className="text-xs text-gray-500">Il nuovo utente dovrà cambiare la password iniziale al primo accesso.</p>
        </form>
      </details>

      <section className="card space-y-3">
        <label className="label" htmlFor="user-search">Cerca utenti</label>
        <input
          id="user-search"
          className="input"
          type="search"
          placeholder="Nome o email"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <div className="divide-y divide-gray-100">
          {activeUsers.map(renderUserRow)}
          {!activeUsers.length && <p className="py-3 text-sm text-gray-500">Nessun utente attivo trovato.</p>}
        </div>
      </section>

      <details className="card">
        <summary className="cursor-pointer text-sm font-medium text-gray-800">
          Utenti disattivati ({inactiveUsers.length})
        </summary>
        <div className="mt-2 divide-y divide-gray-100">
          {inactiveUsers.map(renderUserRow)}
          {!inactiveUsers.length && <p className="py-3 text-sm text-gray-500">Nessun utente disattivato.</p>}
        </div>
      </details>

      {selectedUser && (
        <form className="card space-y-4" onSubmit={saveCarpoolSettings}>
          <div>
            <h2 className="section-title">Preferenze carpool di {selectedUser.name}</h2>
            <p className="text-xs text-gray-500">Salvando, verranno registrati autore, data e valori modificati.</p>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={form.has_car}
              onChange={(event) => setForm((current) => ({ ...current, has_car: event.target.checked }))}
            />
            Possiede un&apos;auto
          </label>
          <div>
            <label className="label" htmlFor="user-capacity">Posti totali auto (guidatore compreso)</label>
            <select
              id="user-capacity"
              className="input"
              value={form.max_passengers}
              onChange={(event) => setForm((current) => ({ ...current, max_passengers: Number(event.target.value) }))}
              disabled={!form.has_car}
            >
              <option value={4}>4 posti (guidatore compreso)</option>
              <option value={5}>5 posti (guidatore compreso)</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="user-home-location">Luogo di partenza abituale</label>
            <select
              id="user-home-location"
              className="input"
              value={form.home_location}
              onChange={(event) => setForm((current) => ({ ...current, home_location: event.target.value }))}
            >
              <option value="">Nessun luogo preferito</option>
              {locations.map((location) => <option key={location.code} value={location.code}>{location.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="user-work-site">Destinazione predefinita</label>
            <select
              id="user-work-site"
              className="input"
              value={form.default_work_site}
              onChange={(event) => setForm((current) => ({ ...current, default_work_site: event.target.value }))}
            >
              <option value="">Nessuna destinazione predefinita</option>
              {workSites.map((site) => <option key={site.code} value={site.code}>{site.name}</option>)}
            </select>
          </div>
          <button className="btn-primary w-full py-2" disabled={saving}>
            {saving ? "Salvataggio..." : "Salva dati carpool"}
          </button>
        </form>
      )}

      {auditUserId !== null && (
        <section className="card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="section-title">Storico — {users.find((item) => item.id === auditUserId)?.name}</h2>
            <button className="btn-ghost text-xs" onClick={() => { setAuditUserId(null); setAuditEntries([]); }}>Chiudi</button>
          </div>
          {!auditEntries.length ? (
            <p className="text-sm text-gray-500">Nessuna operazione registrata.</p>
          ) : (
            <ol className="space-y-3">
              {auditEntries.map((entry) => (
                <li key={entry.id} className="border-l-2 border-blue-200 pl-3">
                  <p className="text-sm font-medium text-gray-800">{actionLabels[entry.action] ?? entry.action}</p>
                  <p className="text-xs text-gray-500">
                    {new Date(entry.created_at).toLocaleString("it-IT")} · {entry.actor_name}
                  </p>
                  {Object.entries(entry.changes).length > 0 && (
                    <ul className="mt-1 text-xs text-gray-600">
                      {Object.entries(entry.changes).map(([key, change]) => (
                        <li key={key}>
                          {fieldLabels[key] ?? key}: {valueLabel(change.from, locations, workSites)}
                          {" → "}{valueLabel(change.to, locations, workSites)}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

    </div>
  );
}
