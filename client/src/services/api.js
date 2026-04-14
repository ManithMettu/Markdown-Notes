import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

let authToken = null;

export function setAuthToken(token) {
  authToken = token;
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  if (authToken) {
    config.headers.Authorization = `Bearer ${authToken}`;
  }
  return config;
});

function getErrorMessage(error, fallback = "Unexpected request error") {
  return error?.response?.data?.detail || error?.message || fallback;
}

export const authApi = {
  register: async (payload) => {
    try {
      const response = await apiClient.post("/auth/register", payload);
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error, "Failed to register"));
    }
  },
  login: async (payload) => {
    try {
      const response = await apiClient.post("/auth/login", payload);
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error, "Failed to login"));
    }
  },
  me: async () => {
    try {
      const response = await apiClient.get("/auth/me");
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error, "Failed to fetch user"));
    }
  },
};

export const notesApi = {
  list: async () => {
    try {
      const response = await apiClient.get("/notes");
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error, "Failed to load notes"));
    }
  },
  create: async (payload) => {
    try {
      const response = await apiClient.post("/notes", payload);
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error, "Failed to create note"));
    }
  },
  update: async (id, payload) => {
    try {
      const response = await apiClient.put(`/notes/${id}`, payload);
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error, "Failed to update note"));
    }
  },
  remove: async (id) => {
    try {
      await apiClient.delete(`/notes/${id}`);
      return null;
    } catch (error) {
      throw new Error(getErrorMessage(error, "Failed to delete note"));
    }
  },
};
