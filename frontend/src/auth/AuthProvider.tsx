import { useEffect, useRef, useState, type ReactNode } from "react";
import { AuthContext, type User } from "./AuthContext";
import { initializeTimeZone } from "../services/timeZoneService";

// Send the session cookie and the custom header required by the API's non-GET auth routes.
async function authRequest(path: string, body?: object) {
  const response = await fetch(`/api/auth/${path}`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-Indwell-Request": "1",
    },
    body: JSON.stringify(body ?? {}),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(
      data?.message ?? "Unable to complete the request. Please try again.",
    );
  }

  return response;
}

async function getSession(signal?: AbortSignal): Promise<User | null> {
  const response = await fetch("/api/auth/me", {
    credentials: "include",
    signal,
  });

  if (response.status === 401) return null;
  if (!response.ok) {
    throw new Error("Unable to restore your session.");
  }

  return response.json();
}

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // A newer session operation supersedes older responses, even if they are still queued.
  const generation = useRef(0);

  // Finish each cookie or time zone operation before starting the next one.
  const operationQueue = useRef<Promise<void>>(Promise.resolve());

  function enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = operationQueue.current.then(operation);

    // Keep the queue usable after a failed operation while returning the error to its caller.
    operationQueue.current = result.then(
      () => undefined,
      () => undefined,
    );

    return result;
  }

  async function initializeUserTimeZone(
    authenticatedUser: User,
  ): Promise<User> {
    if (authenticatedUser.timeZoneId) {
      return authenticatedUser;
    }

    try {
      const timeZoneId = await initializeTimeZone();

      return {
        ...authenticatedUser,
        timeZoneId,
      };
    } catch (error) {
      console.error("Unable to initialize time zone:", error);
      return authenticatedUser;
    }
  }

  // Restore the cookie-backed session on startup and discard results after effect cleanup.
  useEffect(() => {
    const controller = new AbortController();
    const currentGeneration = ++generation.current;

    void enqueue(async () => {
      try {
        if (controller.signal.aborted) return;

        const sessionUser = await getSession(controller.signal);

        if (
          controller.signal.aborted ||
          currentGeneration !== generation.current
        ) {
          return;
        }

        const initializedUser = sessionUser
          ? await initializeUserTimeZone(sessionUser)
          : null;

        if (
          controller.signal.aborted ||
          currentGeneration !== generation.current
        ) {
          return;
        }

        setUser(initializedUser);
        setError("");
      } catch {
        if (
          !controller.signal.aborted &&
          currentGeneration === generation.current
        ) {
          setError(
            "Unable to connect. Check that the server is running and try again.",
          );
        }
      } finally {
        if (
          !controller.signal.aborted &&
          currentGeneration === generation.current
        ) {
          setLoading(false);
        }
      }
    });

    return () => controller.abort();
  }, []);

  async function refresh() {
    const currentGeneration = ++generation.current;

    return enqueue(async () => {
      setLoading(true);
      setError("");

      try {
        const sessionUser = await getSession();

        const initializedUser = sessionUser
          ? await initializeUserTimeZone(sessionUser)
          : null;

        if (currentGeneration !== generation.current) return;

        setUser(initializedUser);
      } catch {
        if (currentGeneration === generation.current) {
          setError(
            "Unable to connect. Check that the server is running and try again.",
          );
        }
      } finally {
        if (currentGeneration === generation.current) {
          setLoading(false);
        }
      }
    });
  }

  async function authenticate(email: string, password: string) {
    const currentGeneration = ++generation.current;

    return enqueue(async () => {
      const response = await authRequest("login", {
        email,
        password,
      });

      const authenticatedUser: User = await response.json();

      const initializedUser = await initializeUserTimeZone(authenticatedUser);

      if (currentGeneration !== generation.current) return;

      setUser(initializedUser);
      setError("");
    });
  }

  async function demoLogin() {
    const currentGeneration = ++generation.current;

    return enqueue(async () => {
      const response = await authRequest("demo");
      const authenticatedUser: User = await response.json();

      const initializedUser = await initializeUserTimeZone(authenticatedUser);

      if (currentGeneration !== generation.current) return;

      setUser(initializedUser);
      setError("");
    });
  }

  async function register(email: string, password: string) {
    await authRequest("register", {
      email,
      password,
    });
  }

  async function resendVerification(email: string) {
    await authRequest("resend-verification", {
      email,
    });
  }

  async function logout() {
    const currentGeneration = ++generation.current;

    return enqueue(async () => {
      await authRequest("logout");

      if (currentGeneration !== generation.current) return;

      setUser(null);
      setError("");
    });
  }

  // Accept profile updates only while the same account is signed in.
  function updateUser(updatedUser: User) {
    setUser((previous) => {
      if (!previous || previous.id !== updatedUser.id) {
        return previous;
      }

      return updatedUser;
    });
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        refresh,
        authenticate,
        demoLogin,
        register,
        resendVerification,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
