import axios from "axios";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1",
});

function clearTabSession() {
  // Only clear this tab's tokens — never touch other tabs' localStorage keys
  sessionStorage.removeItem("access_token");
  sessionStorage.removeItem("refresh_token");
}

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = sessionStorage.getItem("access_token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    if (err.response?.status === 401 && typeof window !== "undefined") {
      const refresh = sessionStorage.getItem("refresh_token");
      if (refresh) {
        try {
          const { data } = await axios.post(
            `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"}/auth/refresh-token`,
            { refresh_token: refresh }
          );
          sessionStorage.setItem("access_token", data.access_token);
          if (data.refresh_token) sessionStorage.setItem("refresh_token", data.refresh_token);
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
