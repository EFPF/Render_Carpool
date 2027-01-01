// ─── Types ────────────────────────────────────────────────────────────────────

export interface User {
  id: number;
  email: string;
  name: string;
  has_car: boolean;
  max_passengers: number;
  home_location: string | null;
  default_work_site: string | null;
  is_active: boolean;
  is_admin: boolean;
  must_change_password?: boolean;
}

export interface AdminAuditEntry {
  id: number;
  actor_name: string;
  action: string;
  changes: Record<string, { from?: unknown; to?: unknown }>;
  created_at: string;
}

export interface Availability {
  id: number;
  user_id: number;
  user_name: string;
  location_code: string;
  location_name: string;
  location_color: string;
  work_site_code: string;
  date: string;
  is_driver_volunteer: boolean;
  late_departure: string | null;
}

export interface CrewMember {
  user_id: number;
  name: string;
  has_car: boolean;
  max_passengers: number;
  is_driver_volunteer: boolean;
  g_factor: number;
  is_suggested_driver: boolean;
  late_departure: string | null;
}

export interface CrewGroup {
  date: string;
  location_code: string;
  location_name: string;
  location_color: string;
  work_site_code: string;
  members: CrewMember[];
  suggested_driver_id: number | null;
  crew_index: number;
}

export interface UserStats {
  user_id: number;
  name: string;
  has_car: boolean;
  times_driven: number;
  times_available: number;
  g_factor: number;
  weighted_drives: number;
}

export interface LocationInfo {
  code: string;
  name: string;
  color_class: string;
  hex_color: string;
}

export interface WorkSiteInfo {
  code: string;
  name: string;
}

export interface SaveCrewPayload {
  date: string;
  location_code: string;
  work_site_code: string;
  driver_user_id: number;
  member_user_ids: number[];
  max_size: number;
  notes?: string;
}

// ─── Color mapping by location code ──────────────────────────────────────────

export const LOCATION_COLORS: Record<string, { bg: string; text: string; border: string; label: string }> = {
  VB:  { bg: "bg-purple-100", text: "text-purple-800", border: "border-purple-300", label: "Voltabarozzo" },
  TR:  { bg: "bg-orange-100", text: "text-orange-700", border: "border-orange-300", label: "Trambacche"   },
  IS:  { bg: "bg-blue-100",   text: "text-blue-800",   border: "border-blue-300",   label: "Iperscuola"   },
  ARC: { bg: "bg-green-100",  text: "text-green-800",  border: "border-green-300",  label: "Arcugnano"    },
  TRI: { bg: "bg-fuchsia-100",text: "text-fuchsia-800",border: "border-fuchsia-300",label: "Trissino"     },
};

// ─── Auth helpers ─────────────────────────────────────────────────────────────

const TOKEN_KEY = "carpool_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(t: string) {
  localStorage.setItem(TOKEN_KEY, t);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

// ─── Fetch wrapper ────────────────────────────────────────────────────────────

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getToken();
  const res = await fetch(`/api${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  });

  if (!res.ok) {
    if (res.status === 401 && path !== "/auth/login" && typeof window !== "undefined") {
      clearToken();
      if (window.location.pathname !== "/login") window.location.assign("/login");
    }
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail ?? "Errore sconosciuto");
  }
  if (res.status === 204 || res.headers.get("content-length") === "0") {
    return undefined as T;
  }
  return res.json();
}

// ─── API calls ────────────────────────────────────────────────────────────────

export const api = {
  // auth
  login: (email: string, password: string) =>
    apiFetch<{ access_token: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  changePassword: (current_password: string, new_password: string) =>
    apiFetch<{ access_token: string }>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ current_password, new_password }),
    }),

  me: () => apiFetch<User>("/auth/me"),

  register: (data: {
    email: string; name: string; password: string;
    has_car: boolean; max_passengers: number; home_location?: string; default_work_site?: string | null;
  }) => apiFetch<User>("/auth/register", { method: "POST", body: JSON.stringify(data) }),

  // users
  listUsers: (workSite?: string) =>
    apiFetch<User[]>(`/users${workSite ? `?work_site=${encodeURIComponent(workSite)}` : ""}`),
  adminUsers: () => apiFetch<User[]>("/users/admin"),
  updateAdminUser: (userId: number, data: {
    has_car: boolean; max_passengers: number;
    home_location: string | null; default_work_site: string | null;
  }) => apiFetch<User>(`/users/admin/${userId}`, {
    method: "PATCH", body: JSON.stringify(data),
  }),
  resetUserPassword: (userId: number) =>
    apiFetch<{ temporary_password: string }>(`/users/admin/${userId}/password-reset`, { method: "POST" }),
  userAudit: (userId: number) =>
    apiFetch<AdminAuditEntry[]>(`/users/admin/${userId}/audit`),
  createUser: (data: {
    email: string; name: string; password: string; has_car: boolean;
    max_passengers: number; home_location: string | null; default_work_site: string | null;
  }) => apiFetch<User>("/users", { method: "POST", body: JSON.stringify(data) }),
  deactivateUser: (userId: number) =>
    apiFetch<User>(`/users/admin/${userId}/deactivate`, { method: "PATCH" }),
  activateUser: (userId: number) =>
    apiFetch<User>(`/users/admin/${userId}/activate`, { method: "PATCH" }),

  updateMe: (data: Partial<User>) =>
    apiFetch<User>("/users/me", { method: "PATCH", body: JSON.stringify(data) }),

  // availability
  getAvailabilities: (workSite: string, startDate?: string, endDate?: string) => {
    const params = new URLSearchParams({ work_site: workSite });
    if (startDate) params.append("start_date", startDate);
    if (endDate)   params.append("end_date", endDate);
    return apiFetch<Availability[]>(`/availability?${params}`);
  },

  setAvailability: (data: {
    user_id?: number;
    location_code: string; work_site_code: string; date: string;
    is_driver_volunteer: boolean; late_departure?: string | null;
  }) => apiFetch<Availability>("/availability", { method: "POST", body: JSON.stringify(data) }),

  deleteAvailability: (id: number) =>
    apiFetch<void>(`/availability/${id}`, { method: "DELETE" }),

  // crews
  suggestCrews: (date: string, workSite: string, maxPassengers = 5) => {
    const params = new URLSearchParams({
      target_date: date, work_site: workSite,
      max_passengers: String(maxPassengers),
    });
    return apiFetch<CrewGroup[]>(`/crews/suggest?${params}`);
  },

  saveCrew: (data: SaveCrewPayload) =>
    apiFetch<{ ok: boolean; crew_id: number }>("/crews/save", {
      method: "POST", body: JSON.stringify(data),
    }),

  crewHistory: (workSite?: string) => {
    const params = workSite ? `?work_site=${workSite}` : "";
    return apiFetch<unknown[]>(`/crews/history${params}`);
  },

  // stats
  gFactors: (workSite?: string) =>
    apiFetch<UserStats[]>(`/stats/g-factor${workSite ? `?work_site=${encodeURIComponent(workSite)}` : ""}`),
  locations: () => apiFetch<LocationInfo[]>("/stats/locations"),
  createLocation: (data: { code: string; name: string }) =>
    apiFetch<LocationInfo>("/stats/locations", { method: "POST", body: JSON.stringify(data) }),
  renameLocation: (code: string, name: string) =>
    apiFetch<LocationInfo>(`/stats/locations/${encodeURIComponent(code)}`, {
      method: "PATCH", body: JSON.stringify({ name }),
    }),
  workSites: () => apiFetch<WorkSiteInfo[]>("/work-sites"),
  createWorkSite: (data: WorkSiteInfo) =>
    apiFetch<WorkSiteInfo>("/work-sites", { method: "POST", body: JSON.stringify(data) }),
  renameWorkSite: (code: string, name: string) =>
    apiFetch<WorkSiteInfo>(`/work-sites/${encodeURIComponent(code)}`, {
      method: "PATCH", body: JSON.stringify({ name }),
    }),
};
