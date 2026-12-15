import { api } from "../../../lib/api"

export async function register({ username, email, password }) {
    return (await api.post('/auth/register', { username, email, password })).data
}

export async function login({ email, password }) {
    return (await api.post('/auth/login', { email, password })).data
}

export async function logout() {
    return (await api.post('/auth/logout')).data
}

export async function getMe() {
    return (await api.get('/auth/get-me')).data
}
