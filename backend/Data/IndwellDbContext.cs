using Microsoft.EntityFrameworkCore;
using backend.Models;
using Indwell.Models;
using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;

namespace backend.Data;

public class IndwellDbContext(DbContextOptions<IndwellDbContext> options)
    : DbContext(options), IDataProtectionKeyContext
{
    public DbSet<User> Users { get; set; }
    public DbSet<PendingRegistration> PendingRegistrations => Set<PendingRegistration>();
    public DbSet<ReminderPreferences> ReminderPreferences => Set<ReminderPreferences>();
    public DbSet<QuietHoursPreferences> QuietHoursPreferences => Set<QuietHoursPreferences>();
    public DbSet<WeeklyCommitment> WeeklyCommitments => Set<WeeklyCommitment>();
    public DbSet<OneTimeCommitment> OneTimeCommitments => Set<OneTimeCommitment>();
    public DbSet<SavedPassage> SavedPassages => Set<SavedPassage>();
    public DbSet<VerseFolder> VerseFolders => Set<VerseFolder>();
    public DbSet<SavedPassageFolder> SavedPassageFolders => Set<SavedPassageFolder>();
    public DbSet<ScriptureCache> ScriptureCaches => Set<ScriptureCache>();
    public DbSet<MemorizationProgress> MemorizationProgresses => Set<MemorizationProgress>();
    public DbSet<EmailVerificationToken> EmailVerificationTokens => Set<EmailVerificationToken>();
    public DbSet<DataProtectionKey> DataProtectionKeys { get; set; } = null!;


    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.Entity<User>().HasIndex(user => user.Email).IsUnique();
        modelBuilder.Entity<EmailVerificationToken>(entity =>
        {
            entity.HasKey(t => t.Id);
            entity.HasIndex(t => t.TokenHash).IsUnique();

            entity.Property(t => t.TokenHash)
                .HasMaxLength(64)
                .IsRequired();

            entity.Property(t => t.ExpiresAt).IsRequired();

            entity.HasOne(t => t.PendingRegistration)
                .WithMany(p => p.Tokens)
                .HasForeignKey(t => t.PendingRegistrationId)
                .OnDelete(DeleteBehavior.Cascade);
        });
        // Preference rows are created on first save. Account deletion removes them.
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

        // Commitments belong to an account and are removed with it.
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

        modelBuilder.Entity<SavedPassage>(entity =>
        {
            entity.HasKey(p => p.Id);

            // Prevent saving the same passage twice in the same translation
            entity.HasIndex(p => new
            {
                p.UserId,
                p.Book,
                p.StartChapter,
                p.StartVerse,
                p.EndChapter,
                p.EndVerse,
                p.Translation
            }).IsUnique();

            // Folder links and memorization progress reference the passage together with its owner.
            entity.HasAlternateKey(p => new { p.UserId, p.Id });

            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(p => p.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.Property(p => p.Book).HasMaxLength(100);
            entity.Property(p => p.Translation).HasMaxLength(20);
        });

        modelBuilder.Entity<VerseFolder>(entity =>
        {
            entity.HasKey(f => f.Id);

            // Folder links reference the folder together with its owner.
            entity.HasAlternateKey(f => new { f.UserId, f.Id });

            entity.HasIndex(f => f.UserId);

            entity.HasOne<User>()
                .WithMany()
                .HasForeignKey(f => f.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.Property(f => f.Name).HasMaxLength(100);
            entity.Property(f => f.Color).HasMaxLength(7);
        });

        modelBuilder.Entity<SavedPassageFolder>(entity =>
        {
            entity.HasKey(pf => new
            {
                pf.UserId,
                pf.SavedPassageId,
                pf.VerseFolderId
            });

            // Both foreign keys share UserId so the database enforces same-owner links.
            entity.HasOne<SavedPassage>()
                .WithMany()
                .HasForeignKey(pf => new
                {
                    pf.UserId,
                    pf.SavedPassageId
                })
                .HasPrincipalKey(p => new
                {
                    p.UserId,
                    p.Id
                })
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne<VerseFolder>()
                .WithMany()
                .HasForeignKey(pf => new
                {
                    pf.UserId,
                    pf.VerseFolderId
                })
                .HasPrincipalKey(f => new
                {
                    f.UserId,
                    f.Id
                })
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasIndex(pf => new
            {
                pf.UserId,
                pf.VerseFolderId
            });
        });


        modelBuilder.Entity<ScriptureCache>(entity =>
        {
            entity.HasKey(c => c.Id);

            // One cached copy per passage and translation
            entity.HasIndex(c => new
            {
                c.Book,
                c.StartChapter,
                c.StartVerse,
                c.EndChapter,
                c.EndVerse,
                c.Translation
            }).IsUnique();

            entity.Property(c => c.Book)
                .HasMaxLength(100);

            entity.Property(c => c.Translation)
                .HasMaxLength(20);

            entity.Property(c => c.Text)
                .IsRequired();

            entity.Property(c => c.FetchedAt)
                .IsRequired();
        });

        modelBuilder.Entity<MemorizationProgress>(entity =>
        {
            // Each saved passage has at most one progress record, which is deleted with it.
            entity.HasKey(progress => progress.Id);

            entity.HasIndex(progress => new
            {
                progress.UserId,
                progress.SavedPassageId
            }).IsUnique();

            entity.HasOne<SavedPassage>()
                .WithMany()
                .HasForeignKey(progress => new
                {
                    progress.UserId,
                    progress.SavedPassageId
                })
                .HasPrincipalKey(p => new
                {
                    p.UserId,
                    p.Id
                })
                .OnDelete(DeleteBehavior.Cascade);

            entity.Property(progress => progress.Status)
                .HasMaxLength(20);
        });

    }
}