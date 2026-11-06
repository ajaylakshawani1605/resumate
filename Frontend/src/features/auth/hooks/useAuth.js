import { useContext, useState } from "react"
import { AuthContext } from "../auth.state"
import { login, register, logout } from "../services/auth.api"

export const useAuth = () => {
    const { user, setUser, loading, setLoading } = useContext(AuthContext)
    const [error, setError] = useState("")

    const authenticate = async (action, credentials) => {
        setError("")
        setLoading(true)
        try {
            const data = await action(credentials)
            setUser(data.user)
            return true
        } catch (error) {
            setError(error.response?.data?.message || "Unable to sign in. Check your connection and try again.")
            return false
        } finally {
            setLoading(false)
        }
    }

    const handleLogin = credentials => authenticate(login, credentials)
    const handleRegister = credentials => authenticate(register, credentials)
    const handleLogout = async () => {
        setError("")
        setLoading(true)
        try {
            await logout()
            setUser(null)
            return true
        } catch (error) {
            setError(error.response?.data?.message || "Unable to sign out. Please try again.")
            return false
        } finally {
            setLoading(false)
        }
    }

    return { user, loading, error, handleRegister, handleLogin, handleLogout }
}
