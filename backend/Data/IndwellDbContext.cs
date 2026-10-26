using Microsoft.EntityFrameworkCore;
using backend.Models;

namespace backend.Data;

public class IndwellDbContext(DbContextOptions<IndwellDbContext> options)
    : DbContext(options)
{
    public DbSet<User> Users { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>().HasIndex(user => user.Email).IsUnique();
    }
}