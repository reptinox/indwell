import { useEffect, useState, type ReactNode } from 'react'
import { AuthContext, type User } from './AuthContext'

async function authRequest(path: string, body?: object) {
  const response = await fetch(`/api/auth/${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', 'X-Indwell-Request': '1' },
    body: JSON.stringify(body ?? {}),
  })
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new Error(data?.message ?? 'Unable to complete the request. Please try again.')
  }
  return response
}

async function getSession(signal?: AbortSignal): Promise<User | null> {
  const response = await fetch('/api/auth/me', { credentials: 'include', signal })
  if (response.status === 401) return null
  if (!response.ok) throw new Error('Unable to restore your session.')
  return response.json()
}

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    getSession(controller.signal).then(value => {
      if (controller.signal.aborted) return
      setUser(value)
      setLoading(false)
    }).catch(() => {
      if (controller.signal.aborted) return
      setError('Unable to connect. Check that the server is running and try again.')
      setLoading(false)
    })
    return () => controller.abort()
  }, [])
  async function refresh() {
    setLoading(true)
    setError('')
    try { setUser(await getSession()) }
    catch { setError('Unable to connect. Check that the server is running and try again.') }
    finally { setLoading(false) }
  }

  async function authenticate(mode: 'login' | 'register', email: string, password: string) {
    const response = await authRequest(mode, { email, password })
    setUser(await response.json())
    setError('')
  }
  async function logout() {
    await authRequest('logout')
    setUser(null)
    setError('')
  }

  function updateUser(updatedUser: User) {
    setUser(updatedUser)
  }
  return <AuthContext.Provider value={{
    user,
    loading,
    error,
    refresh,
    authenticate,
    logout,
    updateUser
  }}>
    {children}
  </AuthContext.Provider>
}
