import { createContext, useContext } from 'react'

export interface User {
  id: number
  email: string
  preferredTranslation: string
}
export interface AuthState {
  user: User | null
  loading: boolean
  error: string
  refresh: () => Promise<void>
  authenticate: (mode: 'login' | 'register', email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}
export const AuthContext = createContext<AuthState | null>(null)
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth requires AuthProvider')
  return context
}
