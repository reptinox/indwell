# Indwell

Scripture memory app built with React, TypeScript, Vite, ASP.NET Core 10, and PostgreSQL.

## Run locally

Requirements: Node.js compatible with Vite 8, .NET 10 SDK, PostgreSQL, and the .NET EF tool.

Keep database credentials and the API.Bible key in backend user secrets (not source files):

```powershell
dotnet user-secrets set "ConnectionStrings:IndwellDatabase" "Host=localhost;Database=indwell;Username=YOUR_USER;Password=YOUR_PASSWORD" --project backend
dotnet user-secrets set "ApiBible:ApiKey" "YOUR_API_KEY" --project backend
dotnet dev-certs https --trust
dotnet ef database update --project backend
```

Start the API:

```powershell
dotnet run --project backend --launch-profile https
```

In a separate terminal start the frontend:

```powershell
cd frontend
npm install
npm run dev
```

Open **https://localhost:5173**. Vite exports and uses the ASP.NET development certificate at startup. If the browser reports an untrusted certificate, run `dotnet dev-certs https --trust`, approve the Windows certificate trust prompt, restart both servers, and reopen the browser. Use `localhost` consistently rather than mixing it with `127.0.0.1`. Restart Vite after changing its configuration.

Vite proxies `/api` to `https://localhost:7277`, so browser requests and cookies use one HTTPS origin. The proxy's `secure: false` is only for the backend's local development certificate. Production hosting must serve the frontend and proxy `/api` under one HTTPS origin with trusted certificates; Vite's development proxy does not ship with the production build.

## Authentication

- `/signup` creates a database account and signs it in; `/login` signs in an existing account.
- Email addresses are trimmed and lowercased. Signup passwords must contain 8–128 characters and are stored as hashes.
- The API issues an encrypted HttpOnly, Secure, SameSite=Lax cookie, valid for 30 days with sliding renewal. JavaScript never reads the cookie or stores an authentication token in local storage.
- On page load, `AuthProvider` calls `/api/auth/me` to restore the user. Use `useAuth()` from `frontend/src/auth/AuthContext.ts` for shared user state in future pages. Wrap authenticated routes with `RequireAuth`.
- Profile → Account → Log Out clears the cookie and frontend user state.
- Authentication POST requests send `X-Indwell-Request: 1` to prevent cross-origin form submissions. Cross-origin JavaScript must pass the explicit CORS allowlist.
- Future user-owned endpoints must use `.RequireAuthorization()` and derive the user ID from `ClaimTypes.NameIdentifier`, rather than trusting a user ID supplied by the browser.
- ASP.NET Core protects cookies using its data-protection keys. Production deployments must persist those keys across restarts and share them between instances.

The `EnforceUniqueUserEmail` migration normalizes legacy emails and adds a unique index. If existing accounts have duplicate normalized emails, the migration fails rather than deleting or merging accounts; resolve those duplicates before applying it.

The profile translation selector and schedule remain unfinished features; this authentication work does not add preference saving.

## Verification

```powershell
npm run lint --prefix frontend
npm run build --prefix frontend
dotnet run --project tests/AuthSmoke
```

The authentication smoke test uses backend user secrets (or environment configuration), creates a temporary PostgreSQL database, applies migrations, starts a separate HTTPS API process, and checks signup, input validation, duplicate accounts, cookie security and expiry, session restoration, password hashing, login, and logout. It removes the temporary database afterward. The configured PostgreSQL user needs permission to create databases. Existing application accounts are not changed by this test.

For a browser check, sign up, refresh `/profile`, close and reopen the browser, then log out and confirm `/profile` redirects to `/login`.
