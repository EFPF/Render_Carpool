import { create } from "zustand";
import { api, setToken, clearToken, getToken, User } from "./api";

interface AuthState {
  user: User | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  loadMe: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: false,
  error: null,

  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const { access_token } = await api.login(email, password);
      setToken(access_token);
      const user = await api.me();
      set({ user, loading: false });
    } catch (e: unknown) {
      set({ error: (e as Error).message, loading: false });
    }
  },

  logout: () => {
    clearToken();
    set({ user: null });
  },

  loadMe: async () => {
    if (!getToken()) return;
    try {
      const user = await api.me();
      set({ user });
    } catch {
      clearToken();
      set({ user: null });
    }
  },
}));
