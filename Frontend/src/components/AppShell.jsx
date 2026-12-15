import { Link, NavLink, Outlet } from "react-router"
import { useAuth } from "../features/auth/hooks/useAuth"

export default function AppShell() {
    const { user, submitting, error, handleLogout } = useAuth()
    return (
        <>
            <header className="app-bar">
                <Link className="brand" to="/">Resumate</Link>
                <nav aria-label="Main navigation">
                    <NavLink to="/" end>Resume tailor</NavLink>
                    <NavLink to="/interview-plan">Interview plans</NavLink>
                    <NavLink to="/career/profile">Profile</NavLink>
                    <NavLink to="/career/resumes">Resumes</NavLink>
                    <NavLink to="/career/learning">Learning</NavLink>
                    <NavLink to="/career/jobs">Jobs</NavLink>
                    <NavLink to="/help">Help</NavLink>
                    <span className="account-name">{user.username}</span>
                    <button className="button secondary-button" disabled={submitting} onClick={handleLogout}>{submitting ? 'Signing out...' : 'Sign out'}</button>
                </nav>
            </header>
            {error && <p className="app-alert" role="alert">{error}</p>}
            <Outlet />
        </>
    )
}
