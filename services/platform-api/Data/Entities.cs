namespace PlatformApi.Data;

public class UserEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required string Email { get; set; }
    public required string PasswordHash { get; set; }
    public required string DisplayName { get; set; }
    public string PreferredAyanamsa { get; set; } = "LAHIRI";
    public string PreferredChartStyle { get; set; } = "NORTH";
    public string PreferredLanguage { get; set; } = "en";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public List<BirthProfileEntity> Profiles { get; set; } = [];
}

public class BirthProfileEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public required string FullName { get; set; }
    public string? Gender { get; set; }
    public required string BirthDate { get; set; } // YYYY-MM-DD
    public required string BirthTime { get; set; } // HH:MM
    public string BirthTimeAccuracy { get; set; } = "EXACT";
    public required string PlaceName { get; set; }
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public string IanaTimezone { get; set; } = "Asia/Kolkata";
    public string Ayanamsa { get; set; } = "LAHIRI";
    public string NodeType { get; set; } = "TRUE_NODE";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public UserEntity? User { get; set; }
    public List<ChartSnapshotEntity> Snapshots { get; set; } = [];
}

public class ChartSnapshotEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ProfileId { get; set; }
    public string EngineVersion { get; set; } = "2.0.0";
    public string Ayanamsa { get; set; } = "LAHIRI";
    public string HouseSystem { get; set; } = "WHOLE_SIGN";
    public required string PayloadJson { get; set; }
    public DateTime ComputedAt { get; set; } = DateTime.UtcNow;

    public BirthProfileEntity? Profile { get; set; }
}

public class DiagnosisRunEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ProfileId { get; set; }
    public required string AsOfDate { get; set; }
    public string LifeDomain { get; set; } = "ALL";
    public string? UserConcern { get; set; }
    public int OverallPressureScore { get; set; }
    public required string ResultJson { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class RemedyPlanEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public Guid? ProfileId { get; set; }
    public required string Planet { get; set; }
    public required string Category { get; set; }
    public string Tradition { get; set; } = "PARASHARI";
    public required string Title { get; set; }
    public required string Instructions { get; set; }
    public string? SafetyNote { get; set; }
    public required string StartDate { get; set; }
    public int TargetDays { get; set; } = 40;
    public int CompletedDays { get; set; }
    public string? LastCheckInDate { get; set; }
    public string Status { get; set; } = "ACTIVE"; // ACTIVE | COMPLETED | PAUSED
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class MatchmakingRecordEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public required string PartnerAName { get; set; }
    public required string PartnerBName { get; set; }
    public double TotalScore { get; set; }
    public required string Verdict { get; set; }
    public required string ResultJson { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class TransitAlertEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public Guid ProfileId { get; set; }
    public required string ProfileName { get; set; }
    public required string AlertType { get; set; } // SADE_SATI | DASHA_SHIFT | TRANSIT_INGRESS
    public required string Title { get; set; }
    public required string Message { get; set; }
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
