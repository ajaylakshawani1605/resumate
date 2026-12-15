import { useContext, useState } from "react"
import { AuthContext } from "../auth.state"
import { login, register, logout } from "../services/auth.api"

export const useAuth = () => {
    const { user, setUser, loading, sessionError, setSessionError } = useContext(AuthContext)
    const [error, setError] = useState("")
    const [submitting, setSubmitting] = useState(false)

    const authenticate = async (action, credentials) => {
        setError("")
        setSubmitting(true)
        try {
            const data = await action(credentials)
            setUser(data.user)
            setSessionError("")
            return true
        } catch (error) {
            setError(error.response?.data?.message || "Unable to sign in. Check your connection and try again.")
            return false
        } finally {
            setSubmitting(false)
        }
    }

    const handleLogin = credentials => authenticate(login, credentials)
    const handleRegister = credentials => authenticate(register, credentials)
    const handleLogout = async () => {
        setError("")
        setSubmitting(true)
        try {
            await logout()
            setUser(null)
            setSessionError("")
            return true
        } catch (error) {
            setError(error.response?.data?.message || "Unable to sign out. Please try again.")
            return false
        } finally {
            setSubmitting(false)
        }
    }

    return { user, loading, submitting, error: error || sessionError, handleRegister, handleLogin, handleLogout }
}
