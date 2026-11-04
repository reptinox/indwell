using Microsoft.EntityFrameworkCore;
using backend.Models;
using Indwell.Models;

namespace backend.Data;

public class IndwellDbContext(DbContextOptions<IndwellDbContext> options)
    : DbContext(options)
{
    public DbSet<User> Users { get; set; }
    public DbSet<ReminderPreferences> ReminderPreferences => Set<ReminderPreferences>();
    public DbSet<QuietHoursPreferences> QuietHoursPreferences => Set<QuietHoursPreferences>();
    public DbSet<WeeklyCommitment> WeeklyCommitments => Set<WeeklyCommitment>();
    public DbSet<OneTimeCommitment> OneTimeCommitments => Set<OneTimeCommitment>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.Entity<User>().HasIndex(user => user.Email).IsUnique();
        modelBuilder.Entity<ReminderPreferences>(entity =>
        {
            entity.HasKey(p => p.Id);

            entity.HasIndex(p => p.UserId).IsUnique();

            entity.HasOne<User>()
                .WithOne()
                .HasForeignKey<ReminderPreferences>(p => p.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<QuietHoursPreferences>(entity =>
        {
            entity.HasKey(p => p.Id);

            entity.HasIndex(p => p.UserId).IsUnique();

            entity.HasOne<User>()
                .WithOne()
                .HasForeignKey<QuietHoursPreferences>(p => p.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<WeeklyCommitment>(entity =>
        {
            entity.HasKey(c => c.Id);

            entity.HasIndex(c => c.UserId);

            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(c => c.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<OneTimeCommitment>(entity =>
        {
            entity.HasKey(c => c.Id);

            entity.HasIndex(c => c.UserId);

            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(c => c.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}