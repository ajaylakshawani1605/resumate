import axios from "axios"

export const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || "/api",
    withCredentials: true,
    timeout: 120000,
})

api.interceptors.response.use(response => response, error => {
    if (error.response?.status === 401 && !error.config?.url?.startsWith("/auth/")) {
        window.dispatchEvent(new Event("session-expired"))
    }
    return Promise.reject(error)
})
