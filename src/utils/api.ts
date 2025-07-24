import axios from "axios";
import toast from "react-hot-toast";

const API_BASE_URL =
//   import.meta.env.VITE_API_URL || "http://localhost:3001/api";
  process.env.VITE_API_URL || "http://localhost:3001/api";

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("auth_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("auth_token");
      window.location.href = "/login";
      return Promise.reject(error);
    }

    const message =
      error.response?.data?.error || "An unexpected error occurred";
    toast.error(message);

    return Promise.reject(error);
  }
);

// API service functions
export const authService = {
  login: (email: string, password: string) =>
    api.post("/auth/login", { email, password }),

  register: (userData: any) => api.post("/auth/register", userData),

  getProfile: () => api.get("/auth/profile"),

  updateProfile: (data: any) => api.put("/auth/profile", data),
};

export const readingsService = {
  create: (data: any) => api.post("/readings", data),

  getAll: (params?: any) => api.get("/readings", { params }),

  getStats: (period?: string) =>
    api.get("/readings/stats", { params: { period } }),

  getTrends: (params?: any) => api.get("/readings/trends", { params }),
};

export const alertsService = {
  getConfig: () => api.get("/alerts/config"),

  updateConfig: (data: any) => api.post("/alerts", data),

  getHistory: (params?: any) => api.get("/alerts/history", { params }),

  acknowledge: (alertId: string) => api.patch(`/alerts/${alertId}/acknowledge`),

  toggleConfig: () => api.patch("/alerts/config/toggle"),
};

export const usersService = {
  getPatients: (params?: any) => api.get("/users/patients", { params }),

  getPatientDetail: (patientId: string) =>
    api.get(`/users/patients/${patientId}`),

  getPatientReadings: (patientId: string, params?: any) =>
    api.get(`/users/patients/${patientId}/readings`, { params }),
};
