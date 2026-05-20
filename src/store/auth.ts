import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

interface User {
  id: string;
  name: string;
  email: string;
  role: "user" | "dietician" | "doctor" | "admin";
  is_email_verified: boolean;
  profile_photo_url?: string;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  setAuth: (user: User, access: string, refresh: string) => void;
  updateUser: (user: Partial<User>) => void;
  logout: () => void;
  isAuthenticated: () => boolean;
}

// Tab-isolated localStorage: each tab gets a unique key so tabs never
// overwrite each other's session, but the session survives window-switching.
function makeTabStorage() {
  if (typeof window === "undefined") return localStorage;

  // Assign a stable ID to this tab for its lifetime
  if (!sessionStorage.getItem("__tab_id__")) {
    sessionStorage.setItem("__tab_id__", Math.random().toString(36).slice(2));
  }
  const tabId = sessionStorage.getItem("__tab_id__")!;
  const key = `nutriplan-auth:${tabId}`;

  return {
    getItem: (_: string) => localStorage.getItem(key),
    setItem: (_: string, value: string) => localStorage.setItem(key, value),
    removeItem: (_: string) => localStorage.removeItem(key),
  };
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      setAuth: (user, access, refresh) => {
        if (typeof window !== "undefined") {
          sessionStorage.setItem("access_token", access);
          sessionStorage.setItem("refresh_token", refresh);
        }
        set({ user, accessToken: access, refreshToken: refresh });
      },
      updateUser: (partial) =>
        set((s) => ({ user: s.user ? { ...s.user, ...partial } : null })),
      logout: () => {
        if (typeof window !== "undefined") {
          sessionStorage.removeItem("access_token");
          sessionStorage.removeItem("refresh_token");
        }
        set({ user: null, accessToken: null, refreshToken: null });
      },
      isAuthenticated: () => !!get().user && !!get().accessToken,
    }),
    {
      name: "nutriplan-auth",
      storage: createJSONStorage(makeTabStorage),
      partialize: (s) => ({ user: s.user, accessToken: s.accessToken, refreshToken: s.refreshToken }),
    }
  )
);
