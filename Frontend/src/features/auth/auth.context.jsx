import { useEffect, useState } from "react";
import { AuthContext } from "./auth.state";
import { getMe } from "./services/auth.api";


export const AuthProvider = ({ children }) => { 

    const [user, setUser] = useState(null)
    const [loading, setLoading] = useState(true)
    const [sessionError, setSessionError] = useState("")

    useEffect(() => {
        let active = true
        getMe()
            .then(data => { if (active) setUser(data.user) })
            .catch(error => {
                if (active) {
                    setUser(null)
                    if (error.response?.status !== 401) setSessionError("Unable to connect to the server. Check that the backend is running, then try signing in.")
                }
            })
            .finally(() => { if (active) setLoading(false) })
        return () => { active = false }
    }, [])

    useEffect(() => {
        const expire = () => {
            setUser(null)
            setSessionError("Your session has expired. Please sign in again.")
        }
        window.addEventListener("session-expired", expire)
        return () => window.removeEventListener("session-expired", expire)
    }, [])


    return (
        <AuthContext.Provider value={{user,setUser,loading,setLoading,sessionError,setSessionError}} >
            {children}
        </AuthContext.Provider>
    )

    
}
