
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'

type AuthMode = 'login' | 'signup' | 'forgot'

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

function Auth() {
  const navigate = useNavigate()

  const [mode, setMode] = useState<AuthMode>('login')

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Switch authentication screen
  const switchMode = (newMode: AuthMode) => {
    setName('')
    setEmail('')
    setPassword('')
    setError('')
    setSuccess('')
    setMode(newMode)
  }

  // Handle form submission
  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    setError('')
    setSuccess('')

    // Forgot password is not connected yet
    if (mode === 'forgot') {
      setError('Password reset functionality is coming soon.')
      return
    }

    setLoading(true)

    try {
      const endpoint =
        mode === 'login'
          ? '/auth/login'
          : '/auth/register'

      const requestBody =
        mode === 'login'
          ? { email, password }
          : { name, email, password }

      const response = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Something went wrong')
      }

      if (mode === 'signup') {
        setSuccess('Account created successfully! Please sign in.')

        setName('')
        setPassword('')
        setMode('login')

      } else {
        // Save JWT token for this browser session
        sessionStorage.setItem('devconnect_token', data.token)

        // Save logged-in user details
        sessionStorage.setItem(
          'devconnect_user',
          JSON.stringify(data.user)
        )

        // Open dashboard
        navigate('/dashboard')
      }

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to connect to the server'
      )

    } finally {
      setLoading(false)
    }
  }

  const isLogin = mode === 'login'
  const isSignup = mode === 'signup'
  const isForgot = mode === 'forgot'

  return (
    <div className="auth-container">

      {/* Left section */}
      <div className="auth-left">
        <div className="brand">
          <div className="brand-icon">D</div>
          <span>DevConnect</span>
        </div>

        <div className="hero-content">
          <div className="hero-badge">
            <span className="status-dot"></span>
            BUILT FOR DEVELOPERS
          </div>

          <h1>
            Build together.
            <br />
            <span>Grow together.</span>
          </h1>

          <p>
            Your team's workspace for projects, tasks,
            conversations and collaboration.
          </p>

          <div className="feature-list">
            <div>✓ Manage projects in one place</div>
            <div>✓ Collaborate with your team</div>
            <div>✓ Track progress in real time</div>
          </div>
        </div>

        <div className="left-footer">
          © 2026 DevConnect. All rights reserved.
        </div>
      </div>

      {/* Right section */}
      <div className="auth-right">
        <div className="auth-card">

          <div className="mobile-brand">
            <div className="brand-icon">D</div>
            <span>DevConnect</span>
          </div>

          <div className="form-heading">
            <h2>
              {isLogin
                ? 'Welcome back!'
                : isSignup
                  ? 'Create your account'
                  : 'Forgot password?'}
            </h2>

            <p>
              {isLogin
                ? 'Enter your details to access your workspace.'
                : isSignup
                  ? 'Join your team and start collaborating.'
                  : 'Enter your email address to receive password reset instructions.'}
            </p>
          </div>

          <form onSubmit={handleSubmit}>

            {isSignup && (
              <div className="form-group">
                <label htmlFor="name">Full name</label>
                <input
                  id="name"
                  type="text"
                  placeholder="Enter your full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="form-group">
              <label htmlFor="email">Email address</label>
              <input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            {!isForgot && (
              <div className="form-group">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </div>
            )}

            {isLogin && (
              <div className="forgot-password">
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                >
                  Forgot password?
                </button>
              </div>
            )}

            {/* Error message */}
            {error && (
              <div role="alert" style={{ color: '#ff6b6b', marginBottom: '15px' }}>
                {error}
              </div>
            )}

            {/* Success message */}
            {success && (
              <div role="status" style={{ color: '#00ff88', marginBottom: '15px' }}>
                {success}
              </div>
            )}

            <button
              type="submit"
              className="submit-btn"
              disabled={loading}
            >
              {loading
                ? 'Please wait...'
                : isLogin
                  ? 'Sign In'
                  : isSignup
                    ? 'Create Account'
                    : 'Send Reset Instructions'}

              {!loading && <span>→</span>}
            </button>

          </form>

          <div className="switch-auth">
            {isForgot ? (
              <button
                type="button"
                onClick={() => switchMode('login')}
              >
                ← Back to Sign In
              </button>
            ) : (
              <>
                {isLogin
                  ? "Don't have an account?"
                  : 'Already have an account?'}

                <button
                  type="button"
                  onClick={() => switchMode(isLogin ? 'signup' : 'login')}
                >
                  {isLogin ? 'Sign up' : 'Sign in'}
                </button>
              </>
            )}
          </div>

          <div className="security-note">
            <span>♧</span>
            Your workspace is private and secure.
          </div>

        </div>
      </div>

    </div>
  )
}

export default Auth
