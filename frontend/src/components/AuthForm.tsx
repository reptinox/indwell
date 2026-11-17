import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import ProfileIcon from '../assets/ProfileIcon.png'

export default function AuthForm({
  signup = false,
}: {
  signup?: boolean
}) {
  const {
    user,
    loading,
    authenticate,
    demoLogin,
    register,
    resendVerification,
  } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [registered, setRegistered] = useState(false)

  if (loading) {
    return (
      <main className="auth-page">
        <p role="status">Loading your account…</p>
      </main>
    )
  }

  if (user) return <Navigate to="/profile" replace />

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    setError('')
    setMessage('')

    if (signup && password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setBusy(true)

    try {
      if (signup) {
        await register(email, password)
        setRegistered(true)
        setPassword('')
        setConfirmPassword('')
      } else {
        await authenticate(email, password)
      }
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to connect. Please try again.'
      )
    } finally {
      setBusy(false)
    }
  }

  async function openDemo() {
    if (busy) return

    setBusy(true)
    setError('')
    setMessage('')

    try {
      await demoLogin()
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to open the demo account. Please try again.'
      )
    } finally {
      setBusy(false)
    }
  }

  async function resend() {
    if (busy) return

    setBusy(true)
    setError('')
    setMessage('')

    try {
      await resendVerification(email)
      setMessage(
        'If your registration is eligible, another verification email will be sent.'
      )
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Unable to resend verification email.'
      )
    } finally {
      setBusy(false)
    }
  }

  if (signup && registered) {
    return (
      <main className="auth-page">
        <div className="auth-card">
          <div className="auth-heading">
            <div className="auth-icon">
              <img src={ProfileIcon} alt="" />
            </div>

            <h1>Check Your Email</h1>

            <p>
              If your registration can be completed, we've sent a
              verification link to <strong>{email}</strong>.
            </p>

            <p>
              Open the email and follow the link to verify your
              address before logging in.
            </p>
          </div>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          {message && (
            <p className="auth-hint" role="status">
              {message}
            </p>
          )}

          <button
            className="auth-submit"
            type="button"
            onClick={resend}
            disabled={busy}
          >
            {busy ? 'Please wait…' : 'Resend Verification Email'}
          </button>

          <p className="auth-switch">
            Already verified? <Link to="/login">Log In</Link>
          </p>

          <p className="auth-switch">
            <button
              type="button"
              className="auth-text-button"
              onClick={() => {
                setRegistered(false)
                setMessage('')
                setError('')
              }}
              disabled={busy}
            >
              Use a different email
            </button>
          </p>
        </div>
      </main>
    )
  }

  return (
    <main className="auth-page">
      <form
        className="auth-card"
        onSubmit={submit}
        aria-labelledby="auth-title"
        aria-busy={busy}
      >
        <div className="auth-heading">
          <div className="auth-icon">
            <img src={ProfileIcon} alt="" />
          </div>

          <h1 id="auth-title">
            {signup ? 'Sign Up' : 'Log In'}
          </h1>

          <p>
            {signup
              ? "Begin keeping God's Word close."
              : 'Welcome back. Pick up where you left off.'}
          </p>
        </div>

        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            maxLength={254}
            placeholder="you@example.com"
            value={email}
            onChange={event => setEmail(event.target.value)}
            required
            disabled={busy}
          />
        </label>

        <label>
          Password
          <input
            type="password"
            autoComplete={signup ? 'new-password' : 'current-password'}
            minLength={signup ? 8 : undefined}
            maxLength={128}
            placeholder={
              signup ? 'Create a password' : 'Enter your password'
            }
            aria-describedby={signup ? 'password-hint' : undefined}
            value={password}
            onChange={event => setPassword(event.target.value)}
            required
            disabled={busy}
          />
        </label>

        {signup && (
          <>
            <p className="auth-hint" id="password-hint">
              Use 8–128 characters.
            </p>

            <label>
              Confirm password
              <input
                type="password"
                autoComplete="new-password"
                maxLength={128}
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={event =>
                  setConfirmPassword(event.target.value)
                }
                required
                disabled={busy}
              />
            </label>
          </>
        )}

        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}

        <button
          className="auth-submit"
          type="submit"
          disabled={busy}
        >
          {busy
            ? 'Please wait…'
            : signup
              ? 'Create Account'
              : 'Log In'}
        </button>

        <button
          className="auth-demo"
          type="button"
          onClick={openDemo}
          disabled={busy}
        >
          {busy ? 'Please wait…' : 'Demo Account'}
        </button>

        <p className="auth-switch">
          {signup
            ? 'Already have an account? '
            : 'Need an account? '}

          <Link to={signup ? '/login' : '/signup'}>
            {signup ? 'Log In' : 'Sign Up'}
          </Link>
        </p>
      </form>
    </main>
  )
}