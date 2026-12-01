
using backend.Data;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public class DemoCleanupService(
    IServiceScopeFactory scopeFactory,
    ILogger<DemoCleanupService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(
        CancellationToken stoppingToken)
    {
        // Check immediately, then once every day.
        await CleanupExpiredDemos(stoppingToken);

        using var timer = new PeriodicTimer(
            TimeSpan.FromDays(1));

        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            await CleanupExpiredDemos(stoppingToken);
        }
    }

    private async Task CleanupExpiredDemos(
        CancellationToken cancellationToken)
    {
        try
        {
            // Resolve a scoped DbContext for each run of the hosted service.
            using var scope = scopeFactory.CreateScope();

            var db = scope.ServiceProvider
                .GetRequiredService<IndwellDbContext>();

            var expiredUsers = await db.Users
                .Where(u => u.IsDemo &&
                    u.DemoExpiresAt <= DateTime.UtcNow)
                .ToListAsync(cancellationToken);

            if (expiredUsers.Count == 0)
                return;

            // Account deletion also removes the demo's user-owned data through cascade rules.
            db.Users.RemoveRange(expiredUsers);

            await db.SaveChangesAsync(cancellationToken);

            logger.LogInformation(
                "Deleted {Count} expired demo accounts.",
                expiredUsers.Count);
        }
        catch (OperationCanceledException)
            when (cancellationToken.IsCancellationRequested)
        {
            // Application is shutting down.
        }
        catch (Exception ex)
        {
            logger.LogError(
                ex, "Failed to clean up expired demo accounts.");
        }
    }
}