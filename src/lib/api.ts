import axios from "axios";

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

const api = axios.create({ baseURL: BASE });

// ── Tab session helpers ────────────────────────────────────────────────────

function clearTabSession() {
  sessionStorage.removeItem("access_token");
  sessionStorage.removeItem("refresh_token");
}

// ── In-memory GET cache ────────────────────────────────────────────────────
// First visit fetches from network; navigating back to the same page within
// 30 s returns instantly from cache. Mutations bust the relevant root.

const cache = new Map<string, { data: unknown; ts: number }>();
const CACHE_TTL = 5 * 60_000; // 5 minutes

export function invalidateCache(urlPrefix: string) {
  Array.from(cache.keys()).forEach((key) => {
    if (key.startsWith(urlPrefix)) cache.delete(key);
  });
}

// ── Request interceptor ────────────────────────────────────────────────────
// 1. Attach Bearer token
// 2. Serve cached GET responses immediately (no network round-trip)

api.interceptors.request.use((config) => {
  // 1. Auth token
  if (typeof window !== "undefined") {
    const token = sessionStorage.getItem("access_token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }

  // 2. GET cache hit → override adapter so axios resolves instantly
  if (config.method?.toLowerCase() === "get" && config.url) {
    const cacheKey = config.url + JSON.stringify(config.params ?? "");
    const hit = cache.get(cacheKey);
    if (hit && Date.now() - hit.ts < CACHE_TTL) {
      config.adapter = () =>
        Promise.resolve({
          data: hit.data,
          status: 200,
          statusText: "OK (cached)",
          headers: {},
          config,
        });
    }
  }

  return config;
});

// ── Response interceptors ─────────────────────────────────────────────────

api.interceptors.response.use(
  (res) => {
    const method = res.config.method?.toLowerCase() ?? "";

    // Store fresh GET responses in cache
    if (method === "get" && res.config.url && res.statusText !== "OK (cached)") {
      const cacheKey = res.config.url + JSON.stringify(res.config.params ?? "");
      cache.set(cacheKey, { data: res.data, ts: Date.now() });
    }

    // Bust cache for the resource root on any mutation
    if (["post", "put", "patch", "delete"].includes(method)) {
      const root = "/" + (res.config.url?.split("?")[0].split("/").filter(Boolean)[0] ?? "");
      invalidateCache(root);
    }

    return res;
  },

  // 401 → try refresh, then retry; otherwise redirect to login
  async (err) => {
    if (err.response?.status === 401 && typeof window !== "undefined") {
      const refresh = sessionStorage.getItem("refresh_token");
      if (refresh) {
        try {
          const { data } = await axios.post(`${BASE}/auth/refresh-token`, {
            refresh_token: refresh,
          });
          sessionStorage.setItem("access_token", data.access_token);
          if (data.refresh_token)
            sessionStorage.setItem("refresh_token", data.refresh_token);
          err.config.headers.Authorization = `Bearer ${data.access_token}`;
          return api(err.config);
        } catch {
          clearTabSession();
          window.location.href = "/login?reason=session_expired";
        }
      } else {
        clearTabSession();
        window.location.href = "/login?reason=session_expired";
      }
    }
    return Promise.reject(err);
  }
);

export default api;
