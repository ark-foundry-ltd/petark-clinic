// lib/api.ts
import axios from "axios";

const api = axios.create({
    baseURL: process.env.NEXT_PUBLIC_API_URL,
    timeout: 30000,
});

api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem("clinic_token");
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// A 403 means "not allowed", not "something broke": surface the friendly message
api.interceptors.response.use(
    (res) => res,
    (error) => {
        if (axios.isAxiosError(error) && error.response?.status === 403) {
            error.message =
                error.response.data?.message ?? "You don't have access to this.";
        }
        return Promise.reject(error);
    }
);

export const isForbiddenError = (error: unknown) =>
    axios.isAxiosError(error) && error.response?.status === 403;

export default api;