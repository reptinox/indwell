import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "./AuthContext";

export default function RequireAuth() {
  const { user, loading, error, refresh } = useAuth();
  // Wait for session restoration before deciding whether to redirect to login.
  if (loading)
    return (
      <main className="auth-page">
        <p role="status">Loading your account…</p>
      </main>
    );
  if (error)
    return (
      <main className="auth-page">
        <div role="alert">
          {error}
          <button onClick={() => void refresh()}>Try again</button>
        </div>
      </main>
    );
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
