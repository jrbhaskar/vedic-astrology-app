using Microsoft.EntityFrameworkCore;

namespace PlatformApi.Data;

public class JyotishDbContext(DbContextOptions<JyotishDbContext> options) : DbContext(options)
{
    public DbSet<UserEntity> Users => Set<UserEntity>();
    public DbSet<BirthProfileEntity> BirthProfiles => Set<BirthProfileEntity>();
    public DbSet<ChartSnapshotEntity> ChartSnapshots => Set<ChartSnapshotEntity>();
    public DbSet<DiagnosisRunEntity> DiagnosisRuns => Set<DiagnosisRunEntity>();
    public DbSet<RemedyPlanEntity> RemedyPlans => Set<RemedyPlanEntity>();
    public DbSet<MatchmakingRecordEntity> MatchmakingRecords => Set<MatchmakingRecordEntity>();
    public DbSet<TransitAlertEntity> TransitAlerts => Set<TransitAlertEntity>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<UserEntity>(e =>
        {
            e.HasKey(u => u.Id);
            e.HasIndex(u => u.Email).IsUnique();
        });

        modelBuilder.Entity<BirthProfileEntity>(e =>
        {
            e.HasKey(p => p.Id);
            e.HasOne(p => p.User)
                .WithMany(u => u.Profiles)
                .HasForeignKey(p => p.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ChartSnapshotEntity>(e =>
        {
            e.HasKey(s => s.Id);
            e.HasIndex(s => new { s.ProfileId, s.EngineVersion, s.Ayanamsa, s.HouseSystem }).IsUnique();
            e.HasOne(s => s.Profile)
                .WithMany(p => p.Snapshots)
                .HasForeignKey(s => s.ProfileId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<DiagnosisRunEntity>(e => e.HasKey(d => d.Id));
        modelBuilder.Entity<RemedyPlanEntity>(e => e.HasKey(r => r.Id));
        modelBuilder.Entity<MatchmakingRecordEntity>(e => e.HasKey(m => m.Id));
        modelBuilder.Entity<TransitAlertEntity>(e => e.HasKey(a => a.Id));
    }
}
