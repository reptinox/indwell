import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import ProfileIcon from '../assets/ProfileIcon.png'

export default function AuthForm({ signup = false }: { signup?: boolean }) {
  const { user, loading, authenticate } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (loading) return <main className="auth-page"><p role="status">Loading your account…</p></main>
  if (user) return <Navigate to="/profile" replace />
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setError('')
    if (signup && password !== confirmPassword) { setError('Passwords do not match.'); return }
    setBusy(true)
    try { await authenticate(signup ? 'register' : 'login', email, password) }
    catch (error) { setError(error instanceof Error ? error.message : 'Unable to connect. Please try again.') }
    finally { setBusy(false) }
  }
  return <main className="auth-page">
    <form className="auth-card" onSubmit={submit} aria-labelledby="auth-title" aria-busy={busy}>
      <div className="auth-heading">
        <div className="auth-icon"><img src={ProfileIcon} alt="" /></div>
        <h1 id="auth-title">{signup ? 'Sign Up' : 'Log In'}</h1>
        <p>{signup ? "Begin keeping God's Word close." : "Welcome back. Pick up where you left off."}</p>
      </div>
      <label>Email<input type="email" autoComplete="email" maxLength={254} placeholder="you@example.com" value={email}
        onChange={event => setEmail(event.target.value)} required disabled={busy} /></label>
      <label>Password<input type="password" autoComplete={signup ? 'new-password' : 'current-password'}
        minLength={signup ? 8 : undefined} maxLength={128} placeholder={signup ? "Create a password" : "Enter your password"}
        aria-describedby={signup ? "password-hint" : undefined} value={password}
        onChange={event => setPassword(event.target.value)} required disabled={busy} /></label>
      {signup && <><p className="auth-hint" id="password-hint">Use 8–128 characters.</p><label>Confirm password<input type="password"
        autoComplete="new-password" placeholder="Re-enter your password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)}
        required disabled={busy} /></label></>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create Account' : 'Log In'}</button>
      <p className="auth-switch">{signup ? 'Already have an account? ' : 'Need an account? '}
        <Link to={signup ? '/login' : '/signup'}>{signup ? 'Log In' : 'Sign Up'}</Link></p>
    </form>
  </main>
}
