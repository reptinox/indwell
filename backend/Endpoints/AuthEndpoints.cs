
using System.Net.Mail;
using System.Security.Claims;
using backend.Data;
using backend.Models;
using backend.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace backend.Endpoints;

public static class AuthEndpoints
{
    // Reuse success messages when the address is ineligible to limit account disclosure.
    private const string RegistrationMessage =
        "If this email can be registered, a verification link will be sent.";

    private const string ResendMessage =
        "If this email has a pending registration, a verification link will be sent if eligible.";

    private static readonly TimeSpan EmailCooldown =
        TimeSpan.FromMinutes(5);

    private static readonly TimeSpan TokenLifetime =
        TimeSpan.FromHours(24);

    public static void MapAuthEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/auth");

        // Restore the frontend session from the authentication cookie.
        group.MapGet("/me", async (
            HttpContext context,
            IndwellDbContext db) =>
        {
            if (!int.TryParse(
                    context.User.FindFirstValue(
                        ClaimTypes.NameIdentifier), out var id))
                return Results.Unauthorized();

            var user = await db.Users.FindAsync(id);

            if (user is null)
            {
                await context.SignOutAsync(
                    CookieAuthenticationDefaults.AuthenticationScheme);

                return Results.Unauthorized();
            }

            return Results.Ok(Profile(user));
        }).RequireAuthorization();

        // Keep credentials in a pending registration until email ownership is verified.
        group.MapPost("/register", async (
            RegisterRequest request,
            IndwellDbContext db,
            PasswordHasher<User> hasher,
            EmailService emailService,
            ILogger<Program> logger) =>
        {
            var email = NormalizeEmail(request.Email);

            if (!IsValidEmail(email))
                return Results.BadRequest(new
                {
                    message = "Enter a valid email address."
                });

            if (string.IsNullOrWhiteSpace(request.Password) ||
                request.Password.Length < 8 ||
                request.Password.Length > 128)
                return Results.BadRequest(new
                {
                    message = "Use a password between 8 and 128 characters."
                });

            if (await db.Users.AnyAsync(u => u.Email == email))
                return Results.Ok(new { message = RegistrationMessage });

            // Registration cannot overwrite an existing pending password.
            if (await db.PendingRegistrations.AnyAsync(p => p.Email == email))
                return Results.Ok(new { message = RegistrationMessage });

            var now = DateTime.UtcNow;
            var token = VerificationTokenService.GenerateToken();

            var temporaryUser = new User { Email = email };

            var pending = new PendingRegistration
            {
                Email = email,
                PasswordHash = hasher.HashPassword(
                    temporaryUser, request.Password),
                LastEmailSentAt = now,
                Tokens = new List<EmailVerificationToken>
                {
                    CreateToken(token, now)
                }
            };

            // Persist the pending password hash and token before requesting email delivery.
            db.PendingRegistrations.Add(pending);

            try
            {
                await db.SaveChangesAsync();
            }
            catch (DbUpdateException ex) when (IsUniqueViolation(ex))
            {
                return Results.Ok(new { message = RegistrationMessage });
            }

            try
            {
                await emailService.SendVerificationEmail(email, token);
            }
            catch (Exception ex) when (IsEmailDeliveryException(ex))
            {
                logger.LogError(
                    ex, "Initial verification email request failed.");

                return Results.Json(
                    new { message = "Email service temporarily unavailable. Please try resending in a few minutes." },
                    statusCode: 503);
            }

            return Results.Ok(new { message = RegistrationMessage });
        })
        .RequireRateLimiting("registration");

        // Resend verification email
        group.MapPost("/resend-verification", async (
            ResendVerificationRequest request,
            IndwellDbContext db,
            EmailService emailService,
            ILogger<Program> logger) =>
        {
            var email = NormalizeEmail(request.Email);

            if (!IsValidEmail(email))
                return Results.BadRequest(new
                {
                    message = "Enter a valid email address."
                });

            await CleanupExpiredTokens(db);

            var now = DateTime.UtcNow;

            // Atomically claim the resend cooldown.
            // Only one concurrent request can update the timestamp.
            var updated = await db.PendingRegistrations
                .Where(p =>
                    p.Email == email &&
                    p.LastEmailSentAt <= now - EmailCooldown)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(p => p.LastEmailSentAt, now));

            if (updated == 0)
                return Results.Ok(new { message = ResendMessage });

            var pending = await db.PendingRegistrations
                .FirstOrDefaultAsync(p => p.Email == email);

            if (pending is null)
                return Results.Ok(new { message = ResendMessage });

            var token = VerificationTokenService.GenerateToken();

            db.EmailVerificationTokens.Add(new EmailVerificationToken
            {
                PendingRegistrationId = pending.Id,
                TokenHash = VerificationTokenService.HashToken(token),
                ExpiresAt = now.Add(TokenLifetime)
            });

            try
            {
                await db.SaveChangesAsync();
            }
            catch (DbUpdateException ex) when (
                IsUniqueViolation(ex) ||
                IsForeignKeyViolation(ex))
            {
                // Verification may have completed concurrently.
                return Results.Ok(new { message = ResendMessage });
            }

            try
            {
                await emailService.SendVerificationEmail(email, token);
            }
            catch (Exception ex) when (IsEmailDeliveryException(ex))
            {
                logger.LogError(
                    ex, "Verification resend request failed.");

                // Restore resend eligibility only if this request
                // still owns the cooldown timestamp.
                await db.PendingRegistrations
                    .Where(p =>
                        p.Id == pending.Id &&
                        p.LastEmailSentAt == now)
                    .ExecuteUpdateAsync(setters => setters
                        .SetProperty(
                            p => p.LastEmailSentAt,
                            now - EmailCooldown));

                return Results.Json(
                    new
                    {
                        message = "Email service temporarily unavailable. Please try again."
                    },
                    statusCode: 503);
            }

            return Results.Ok(new { message = ResendMessage });
        })
        .RequireRateLimiting("resend-verification");

        // Verify email
        group.MapPost("/verify-email", async (
            VerifyEmailRequest request,
            IndwellDbContext db) =>
        {
            var token = request.Token ?? "";

            if (token.Length != 64 || !token.All(Uri.IsHexDigit))
                return Results.BadRequest(new
                {
                    message = "Invalid verification link."
                });

            var tokenHash = VerificationTokenService.HashToken(token);

            await using var transaction =
                await db.Database.BeginTransactionAsync();

            // Lock the pending registration so verification attempts using different links
            // for the same email still serialize on one row.
            var pending = await db.PendingRegistrations
                .FromSqlInterpolated($"""
                    SELECT p.*
                    FROM "PendingRegistrations" AS p
                    JOIN "EmailVerificationTokens" AS t
                        ON t."PendingRegistrationId" = p."Id"
                    WHERE t."TokenHash" = {tokenHash}
                    FOR UPDATE OF p
                    """)
                .FirstOrDefaultAsync();

            if (pending is null)
                return Results.BadRequest(new
                {
                    message = "This verification link is invalid or has already been used."
                });

            // Check the token again after acquiring the parent lock.
            var verificationToken = await db.EmailVerificationTokens
                .FirstOrDefaultAsync(t =>
                    t.TokenHash == tokenHash &&
                    t.PendingRegistrationId == pending.Id);

            if (verificationToken is null)
                return Results.BadRequest(new
                {
                    message = "This verification link is invalid or has already been used."
                });

            if (verificationToken.ExpiresAt <= DateTime.UtcNow)
                return Results.BadRequest(new
                {
                    message = "This verification link has expired."
                });

            var user = new User
            {
                Email = pending.Email,
                PasswordHash = pending.PasswordHash,
                PreferredTranslation = "NIV"
            };

            db.Users.Add(user);

            // Cascade delete consumes all verification tokens.
            db.PendingRegistrations.Remove(pending);

            try
            {
                await db.SaveChangesAsync();
                await transaction.CommitAsync();
            }
            catch (DbUpdateException ex) when (IsUniqueViolation(ex))
            {
                await transaction.RollbackAsync();

                return Results.Conflict(new
                {
                    message = "This registration can no longer be completed."
                });
            }

            return Results.Ok(new
            {
                message = "Email verified successfully! You can now log in."
            });
        })
        .RequireRateLimiting("verify-email");


        // Create a fresh demo account with sample Scripture content.
        group.MapPost("/demo", async (
            IndwellDbContext db,
            ScriptureCacheService scriptureCache,
            HttpContext context) =>
        {
            // Define the six passages every demo account starts with.
            var passages = new[]
            {
                new SavedPassage
                {
                    Book = "PRO",
                    StartChapter = 3,
                    StartVerse = 5,
                    EndChapter = 3,
                    EndVerse = 6,
                    Translation = "NIV"
                },
                new SavedPassage
                {
                    Book = "ISA",
                    StartChapter = 41,
                    StartVerse = 10,
                    EndChapter = 41,
                    EndVerse = 10,
                    Translation = "NIV"
                },
                new SavedPassage
                {
                    Book = "PHP",
                    StartChapter = 4,
                    StartVerse = 6,
                    EndChapter = 4,
                    EndVerse = 7,
                    Translation = "NIV"
                },
                new SavedPassage
                {
                    Book = "COL",
                    StartChapter = 3,
                    StartVerse = 16,
                    EndChapter = 3,
                    EndVerse = 16,
                    Translation = "NIV"
                },
                new SavedPassage
                {
                    Book = "ROM",
                    StartChapter = 12,
                    StartVerse = 2,
                    EndChapter = 12,
                    EndVerse = 2,
                    Translation = "NIV"
                },
                new SavedPassage
                {
                    Book = "MAT",
                    StartChapter = 6,
                    StartVerse = 33,
                    EndChapter = 6,
                    EndVerse = 33,
                    Translation = "NIV"
                }
            };

            // Prepare Scripture text in the shared cache before
            // starting the demo user's database transaction.
            foreach (var passage in passages)
            {
                var text = await scriptureCache.GetPassageTextAsync(
                    passage.Book,
                    passage.StartChapter,
                    passage.StartVerse,
                    passage.EndChapter,
                    passage.EndVerse,
                    passage.Translation
                );

                if (text is null)
                {
                    return Results.Problem(
                        $"Unable to retrieve {passage.Book} for the demo.",
                        statusCode: 503
                    );
                }
            }

            // Commit the demo account and all sample data together so visitors get a complete demo.
            await using var transaction =
                await db.Database.BeginTransactionAsync();

            var demoUser = new User
            {
                Email = $"demo-{Guid.NewGuid():N}@indwell.invalid",
                PasswordHash = "",
                PreferredTranslation = "NIV",
                LastReadBook = "JHN",
                LastReadChapter = 19,
                IsDemo = true,
                DemoExpiresAt = DateTime.UtcNow.AddHours(24)
            };

            db.Users.Add(demoUser);
            await db.SaveChangesAsync();

            // Create the demo folders.
            var faithFolder = new VerseFolder
            {
                UserId = demoUser.Id,
                Name = "Faith & Trust",
                Color = "#6F806A"
            };

            var livingFolder = new VerseFolder
            {
                UserId = demoUser.Id,
                Name = "Living for Christ",
                Color = "#173B35"
            };

            db.VerseFolders.AddRange(faithFolder, livingFolder);
            await db.SaveChangesAsync();

            // Assign the passages to this demo user.
            foreach (var passage in passages)
            {
                passage.UserId = demoUser.Id;
            }

            db.SavedPassages.AddRange(passages);
            await db.SaveChangesAsync();

            // Add the first three verses to Faith & Trust,
            // and the remaining three to Living for Christ.
            for (var i = 0; i < passages.Length; i++)
            {
                db.SavedPassageFolders.Add(new SavedPassageFolder
                {
                    UserId = demoUser.Id,
                    SavedPassageId = passages[i].Id,
                    VerseFolderId = i < 3
                        ? faithFolder.Id
                        : livingFolder.Id
                });
            }

            await db.SaveChangesAsync();
            await transaction.CommitAsync();

            // Issue a cookie only after the demo data has committed.
            await SignIn(context, demoUser);

            return Results.Ok(Profile(demoUser));
        })
        .RequireRateLimiting("demo");

        // Login
        group.MapPost("/login", async (
            RegisterRequest request,
            IndwellDbContext db,
            PasswordHasher<User> hasher,
            HttpContext context) =>
        {
            var email = NormalizeEmail(request.Email);

            if (string.IsNullOrEmpty(request.Password) ||
                request.Password.Length > 128)
                return InvalidCredentials();

            var user = await db.Users
                .FirstOrDefaultAsync(u => u.Email == email);

            if (user is null)
                return InvalidCredentials();

            var result = hasher.VerifyHashedPassword(
                user, user.PasswordHash, request.Password);

            if (result == PasswordVerificationResult.Failed)
                return InvalidCredentials();

            // Upgrade older password hashes when the hasher requests it after a successful login.
            if (result == PasswordVerificationResult.SuccessRehashNeeded)
            {
                user.PasswordHash = hasher.HashPassword(
                    user, request.Password);

                await db.SaveChangesAsync();
            }

            await SignIn(context, user);

            return Results.Ok(Profile(user));
        })
        .RequireRateLimiting("login");

        // Logout
        group.MapPost("/logout", async (HttpContext context) =>
        {
            await context.SignOutAsync(
                CookieAuthenticationDefaults.AuthenticationScheme);

            return Results.NoContent();
        });
    }

    private static EmailVerificationToken CreateToken(string token, DateTime now)
    {
        return new EmailVerificationToken
        {
            TokenHash = VerificationTokenService.HashToken(token),
            ExpiresAt = now.Add(TokenLifetime)
        };
    }

    private static async Task CleanupExpiredTokens(IndwellDbContext db)
    {
        await db.EmailVerificationTokens
            .Where(t => t.ExpiresAt <= DateTime.UtcNow)
            .ExecuteDeleteAsync();
    }

    private static string NormalizeEmail(string? email)
    {
        return (email ?? "").Trim().ToLowerInvariant();
    }

    private static bool IsValidEmail(string email)
    {
        return email.Length <= 254 &&
               MailAddress.TryCreate(email, out var address) &&
               address.Address == email;
    }

    private static bool IsUniqueViolation(DbUpdateException ex)
    {
        return ex.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.UniqueViolation
        };
    }

    private static bool IsForeignKeyViolation(DbUpdateException ex)
    {
        return ex.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.ForeignKeyViolation
        };
    }

    private static bool IsEmailDeliveryException(Exception ex)
    {
        return ex is HttpRequestException or TaskCanceledException;
    }

    private static IResult InvalidCredentials()
    {
        return Results.Json(
            new { message = "Invalid email or password." },
            statusCode: 401);
    }

    private static object Profile(User user)
    {
        return new
        {
            user.Id,
            user.Email,
            user.PreferredTranslation,
            user.TimeZoneId,
            user.LastReadBook,
            user.LastReadChapter
        };
    }

    private static Task SignIn(HttpContext context, User user)
    {
        var identity = new ClaimsIdentity(
            new[]
            {
                new Claim(
                    ClaimTypes.NameIdentifier,
                    user.Id.ToString()),
                new Claim(ClaimTypes.Email, user.Email)
            },
            CookieAuthenticationDefaults.AuthenticationScheme);

        return context.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            new ClaimsPrincipal(identity),
            new AuthenticationProperties
            {
                IsPersistent = true
            });
    }
}

public record RegisterRequest(string Email, string Password);

public record VerifyEmailRequest(string Token);

public record ResendVerificationRequest(string Email);
