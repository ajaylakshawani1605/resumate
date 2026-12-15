import React,{useState} from 'react'
import { useNavigate, useLocation, Link, Navigate } from 'react-router'
import "../auth.form.scss"
import { useAuth } from '../hooks/useAuth'

const Login = () => {

    const { user, loading, submitting, error, handleLogin } = useAuth()
    const navigate = useNavigate()
    const location = useLocation()
    const destination = location.state?.from?.startsWith('/') && !location.state.from.startsWith('//') ? location.state.from : '/'

    const [ email, setEmail ] = useState("")
    const [ password, setPassword ] = useState("")

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (await handleLogin({email,password})) navigate(destination, { replace: true })
    }

    if(loading){
        return (<main className="loading-screen" role="status"><p>Opening Resumate...</p></main>)
    }
    if (user) return <Navigate to={destination} replace />


    return (
        <main className="auth-page">
            <div className="form-container">
                <Link to="/" className="brand">Resumate</Link>
                <h1>Welcome back</h1>
                <p>Sign in to continue your interview preparation.</p>
                {error && <p role="alert">{error}</p>}
                <form onSubmit={handleSubmit}>
                    <div className="input-group">
                        <label htmlFor="email">Email</label>
                        <input
                            onChange={(e) => { setEmail(e.target.value) }}
                            value={email}
                            required
                            autoComplete="email"
                            type="email" id="email" name='email' placeholder='Enter email address' />
                    </div>
                    <div className="input-group">
                        <label htmlFor="password">Password</label>
                        <input
                            onChange={(e) => { setPassword(e.target.value) }}
                            value={password}
                            required
                            autoComplete="current-password"
                            type="password" id="password" name='password' placeholder='Enter password' />
                    </div>
                    <button disabled={submitting} className='button primary-button'>{submitting ? 'Signing in...' : 'Sign in'}</button>
                </form>
                <p>Don't have an account? <Link to={"/register"} >Register</Link> </p>
                <Link to="/help">How Resumate works</Link>
            </div>
        </main>
    )
}

export default Login
