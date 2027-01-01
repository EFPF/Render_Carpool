"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuthStore } from "@/app/lib/store";
import { api, getToken, WorkSiteInfo } from "@/app/lib/api";

type NavIconName = "calendar" | "car" | "chart" | "clock" | "profile" | "users";

interface NavLinkInfo {
  href: string;
  label: string;
  icon: NavIconName;
}

const links: NavLinkInfo[] = [
  { href: "/", label: "Disponibilità", icon: "calendar" },
  { href: "/equipaggi", label: "Equipaggi", icon: "car" },
  { href: "/fattore-g", label: "Fattore G", icon: "chart" },
  { href: "/storico", label: "Storico", icon: "clock" },
  { href: "/impostazioni", label: "Profilo", icon: "profile" },
];

function NavIcon({ name }: { name: NavIconName }) {
  const iconPaths: Record<NavIconName, React.ReactNode> = {
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01" />
      </>
    ),
    car: (
      <>
        <path d="m5 11 1.5-5h11L19 11l1.5 2v5h-17v-5L5 11Z" />
        <path d="M5 11h14M7 18v2M17 18v2M6 15h.01M18 15h.01" />
      </>
    ),
    chart: (
      <>
        <path d="M4 20V10h4v10M10 20V4h4v16M16 20v-7h4v7M2 20h20" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    profile: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="10" cy="7" r="4" />
        <path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
  };

  return (
    <svg
      aria-hidden="true"
      className="h-5 w-5 shrink-0 md:h-4 md:w-4"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.8}
      viewBox="0 0 24 24"
    >
      {iconPaths[name]}
    </svg>
  );
}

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
          <div className="flex min-w-0 items-center gap-2">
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
                      className={`px-2 py-1.5 transition-colors md:px-3 ${sede === site.code ? "bg-blue-600 text-white" : "text-gray-500 hover:bg-gray-50"}`}
                    >
                      <span className="md:hidden">{site.code}</span>
                      <span className="hidden md:inline">{site.name}</span>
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
        {!user.must_change_password && <nav
          aria-label="Navigazione principale"
          className={`-mb-px grid gap-1 ${user.is_admin ? "grid-cols-6" : "grid-cols-5"} md:flex md:gap-1 md:overflow-x-auto`}
        >
          {[...links, ...(user.is_admin ? [{ href: "/utenti", label: "Utenti", icon: "users" as const }] : [])].map((l) => {
            const active = pathname === l.href;
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-w-0 flex-col items-center justify-center gap-1 px-0.5 py-2 text-center border-b-2 transition-colors md:flex-row md:gap-2 md:whitespace-nowrap md:px-3 md:py-2.5 md:text-sm ${
                  active
                    ? "border-blue-600 text-blue-600 font-medium"
                    : "border-transparent text-gray-500 hover:text-gray-800"
                }`}
              >
                <NavIcon name={l.icon} />
                <span className="max-w-full truncate text-[9px] leading-tight md:text-sm">{l.label}</span>
              </Link>
            );
          })}
        </nav>}
      </div>
    </header>
  );
}
