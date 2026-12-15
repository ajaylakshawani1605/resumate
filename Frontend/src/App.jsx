import { RouterProvider } from "react-router"
import { router } from "./app.routes.jsx"
import { AuthProvider } from "./features/auth/auth.context.jsx"
import { InterviewProvider } from "./features/interview/interview.context.jsx"
import { useContext } from "react"
import { AuthContext } from "./features/auth/auth.state"

function SessionApp() {
  const { user } = useContext(AuthContext)
  return <InterviewProvider key={user?.id || "guest"}><RouterProvider router={router} /></InterviewProvider>
}

function App() {

  return (
    <AuthProvider>
      <SessionApp />
    </AuthProvider>
  )
}

export default App
