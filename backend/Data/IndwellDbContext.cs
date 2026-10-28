using Microsoft.EntityFrameworkCore;
using backend.Models;
using Indwell.Models;

namespace backend.Data;

public class IndwellDbContext(DbContextOptions<IndwellDbContext> options)
    : DbContext(options)
{
    public DbSet<User> Users { get; set; }
    public DbSet<ReminderPreferences> ReminderPreferences => Set<ReminderPreferences>();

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
    }
}