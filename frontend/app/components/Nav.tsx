"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuthStore } from "@/app/lib/store";
import { api, getToken, WorkSiteInfo } from "@/app/lib/api";

const links = [
  { href: "/",           label: "Disponibilità" },
  { href: "/equipaggi",  label: "Equipaggi"    },
  { href: "/fattore-g",  label: "Fattore G"    },
  { href: "/storico",    label: "Storico"       },
  { href: "/impostazioni", label: "Profilo"    },
];

export default function Nav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, loadMe } = useAuthStore();
  const [sede, setSede] = useState("ARC");
  const [workSites, setWorkSites] = useState<WorkSiteInfo[]>([]);
  const [workSiteError, setWorkSiteError] = useState("");

  useEffect(() => { loadMe(); }, [loadMe]);

  useEffect(() => {
    if (user?.must_change_password && pathname !== "/cambia-password") {
      router.replace("/cambia-password");
    }
  }, [pathname, router, user?.must_change_password]);

  useEffect(() => {
    if (!user && !getToken() && pathname !== "/login") router.replace("/login");
  }, [pathname, router, user]);

  useEffect(() => {
    if (user?.default_work_site) setSede(user.default_work_site);
  }, [user?.default_work_site]);

  useEffect(() => {
    const loadWorkSites = () => {
      if (!user || user.must_change_password) return;
      api.workSites().then((items) => {
        setWorkSites(items);
        setSede((current) => {
          if (!user?.is_admin && user?.default_work_site) return user.default_work_site;
          return items.some((site) => site.code === current) ? current : (items[0]?.code ?? "");
        });
        setWorkSiteError("");
      }).catch((e: unknown) => setWorkSiteError((e as Error).message));
    };
    loadWorkSites();
    window.addEventListener("workSitesChanged", loadWorkSites);
    return () => window.removeEventListener("workSitesChanged", loadWorkSites);
  }, [user]);

  // expose sede globally via custom event so pages can listen
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("sedeChange", { detail: sede }));
  }, [sede]);

  if (!user) return null; // login page handles its own layout

  return (
    <header className="bg-white border-b border-gray-100 shadow-sm sticky top-0 z-40">
      <div className="max-w-5xl mx-auto px-4">
        {/* Top bar */}
        <div className="flex items-center justify-between h-14">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path d="M5 17H3a2 2 0 01-2-2V5a2 2 0 012-2h11a2 2 0 012 2v3m-4 9h8a2 2 0 002-2v-5a2 2 0 00-2-2h-8a2 2 0 00-2 2v5a2 2 0 002 2z" />
                <circle cx="7" cy="17" r="2" /><circle cx="17" cy="17" r="2" />
              </svg>
            </div>
            <span className="font-semibold text-gray-900 text-sm hidden sm:block">CarPool Manager</span>
          </div>

          <div className="flex items-center gap-2">
            {/* Sede selector */}
            {user.is_admin ? (
              <div className="flex items-center gap-1.5">
                <span className="hidden text-xs text-gray-500 md:inline">Luogo di arrivo</span>
                <div
                  aria-label="Seleziona luogo di arrivo"
                  className="flex rounded-lg border border-gray-200 overflow-hidden text-xs font-medium"
                >
                  {workSites.map((site) => (
                    <button
                      key={site.code}
                      title={`Luogo di arrivo: ${site.name} (${site.code})`}
                      aria-label={`Luogo di arrivo ${site.name}`}
                      onClick={() => setSede(site.code)}
                      className={`px-3 py-1.5 transition-colors ${sede === site.code ? "bg-blue-600 text-white" : "text-gray-500 hover:bg-gray-50"}`}
                    >
                      {site.name}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <span
                className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700"
                title="Destinazione assegnata al tuo profilo"
              >
                Luogo di arrivo: {workSites.find((site) => site.code === sede)?.name ?? sede}
              </span>
            )}
            {workSiteError && <span role="alert" className="text-xs text-red-600">{workSiteError}</span>}

            <span className="hidden sm:block text-sm text-gray-600">{user.name}</span>
            <button
              onClick={() => { logout(); router.replace("/login"); }}
              className="btn-ghost text-xs"
            >Esci</button>
          </div>
        </div>

        {/* Tab nav */}
        {!user.must_change_password && <nav className="flex gap-1 -mb-px overflow-x-auto">
          {[...links, ...(user.is_admin ? [{ href: "/utenti", label: "Utenti" }] : [])].map((l) => {
            const active = pathname === l.href;
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`whitespace-nowrap px-3 py-2.5 text-sm border-b-2 transition-colors ${
                  active
                    ? "border-blue-600 text-blue-600 font-medium"
                    : "border-transparent text-gray-500 hover:text-gray-800"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>}
      </div>
    </header>
  );
}
