import React,{useState} from 'react'
import { useNavigate, Link, Navigate } from 'react-router'
import { useAuth } from '../hooks/useAuth'
import "../auth.form.scss"

const Register = () => {

    const navigate = useNavigate()
    const [ username, setUsername ] = useState("")
    const [ email, setEmail ] = useState("")
    const [ password, setPassword ] = useState("")

    const {user,loading,submitting,error,handleRegister} = useAuth()
    
    const handleSubmit = async (e) => {
        e.preventDefault()
        if (await handleRegister({username,email,password})) navigate("/")
    }

    if(loading){
        return (<main className="loading-screen" role="status"><p>Opening Resumate...</p></main>)
    }
    if (user) return <Navigate to="/" replace />

    return (
        <main className="auth-page">
            <div className="form-container">
                <Link to="/" className="brand">Resumate</Link>
                <h1>Create your account</h1>
                <p>Build a preparation plan around your next role.</p>
                {error && <p role="alert">{error}</p>}

                <form onSubmit={handleSubmit}>

                    <div className="input-group">
                        <label htmlFor="username">Username</label>
                        <input
                            onChange={(e) => { setUsername(e.target.value) }}
                            value={username}
                            required
                            minLength={3}
                            maxLength={40}
                            pattern="[a-zA-Z0-9_ .\-]+"
                            autoComplete="username"
                            type="text" id="username" name='username' placeholder='Enter username' />
                    </div>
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
                            minLength={8}
                            maxLength={72}
                            autoComplete="new-password"
                            type="password" id="password" name='password' placeholder='Enter password' />
                    </div>

                    <small>Use at least 8 characters for your password.</small>
                    <button disabled={submitting} className='button primary-button'>{submitting ? 'Creating account...' : 'Create account'}</button>

                </form>

                <p>Already have an account? <Link to={"/login"} >Login</Link> </p>
            </div>
        </main>
    )
}

export default Register
