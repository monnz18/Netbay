import axios from "axios";

// Set VITE_API_URL in client/.env to point at another server.
// Without it, the app talks to the local server like before.
const baseURL = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/+$/, "");
const headers = { "Content-Type": "application/json" };

// Staff and admin
const api = axios.create({ baseURL, headers });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("netbay_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// If the token is invalid or expired, clear it and return to login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLoginRequest = error.config?.url?.includes("/auth/login");
    if (error.response?.status === 401 && !isLoginRequest) {
      localStorage.removeItem("netbay_token");
      window.location.reload();
    }
    return Promise.reject(error);
  }
);

// Customer portal
export const customerApi = axios.create({ baseURL, headers });

customerApi.interceptors.request.use((config) => {
  const token = localStorage.getItem("netbay_customer_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

customerApi.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLoginRequest = error.config?.url?.includes("/auth/customer-login");
    if (error.response?.status === 401 && !isLoginRequest) {
      localStorage.removeItem("netbay_customer_token");
      window.location.reload();
    }
    return Promise.reject(error);
  }
);

export default api;