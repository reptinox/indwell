import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import ProfileIcon from "../assets/ProfileIcon.png";

type VerificationStatus =
  "ready" | "verifying" | "success" | "error" | "missing";

export default function VerifyEmail() {
  const [searchParams, setSearchParams] = useSearchParams();

  // Keep the token in memory for confirmation and remove it from the current history entry.
  const token = useRef(searchParams.get("token") ?? "");

  const [status, setStatus] = useState<VerificationStatus>(
    token.current ? "ready" : "missing",
  );

  const [message, setMessage] = useState("");

  useEffect(() => {
    if (searchParams.has("token")) {
      setSearchParams(
        (previous) => {
          const updated = new URLSearchParams(previous);
          updated.delete("token");
          return updated;
        },
        { replace: true },
      );
    }
  }, [searchParams, setSearchParams]);

  // Require an explicit click before consuming the verification link.
  async function verify() {
    if (status !== "ready" || !token.current) return;

    setStatus("verifying");
    setMessage("");

    try {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-Indwell-Request": "1",
        },
        body: JSON.stringify({
          token: token.current,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          data?.message ?? "Unable to verify your email. Please try again.",
        );
      }

      token.current = "";
      setStatus("success");
      setMessage(
        "Your email has been verified successfully! You can now log in.",
      );
    } catch (error) {
      setStatus("error");
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to verify your email. Please try again.",
      );
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="auth-heading">
          <div className="auth-icon">
            <img src={ProfileIcon} alt="" />
          </div>

          <h1>Verify Your Email</h1>

          {status === "ready" && (
            <p>
              You're almost ready to begin using Indwell. Click below to verify
              your email address.
            </p>
          )}

          {status === "verifying" && (
            <p role="status">Verifying your email address…</p>
          )}

          {status === "missing" && (
            <p>
              This verification link is missing its token. Please open the link
              from your verification email.
            </p>
          )}

          {status === "success" && <p role="status">{message}</p>}

          {status === "error" && (
            <p className="auth-error" role="alert">
              {message}
            </p>
          )}
        </div>

        {status === "ready" && (
          <button className="auth-submit" type="button" onClick={verify}>
            Verify Email
          </button>
        )}

        {status === "verifying" && (
          <button className="auth-submit" type="button" disabled>
            Verifying…
          </button>
        )}

        {status === "error" && (
          <button
            className="auth-submit"
            type="button"
            onClick={() => setStatus("ready")}
          >
            Try Again
          </button>
        )}

        {status === "success" && (
          <Link className="auth-submit" to="/login">
            Log In
          </Link>
        )}

        {(status === "missing" || status === "error") && (
          <p className="auth-switch">
            Need another verification email?{" "}
            <Link to="/signup">Go to Sign Up</Link>
          </p>
        )}
      </div>
    </main>
  );
}
