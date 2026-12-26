using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using PlatformApi.Data;
using PlatformApi.Services;

var builder = WebApplication.CreateBuilder(args);

// 1. Database Provider (PostgreSQL in production, zero-setup SQLite fallback for local dev)
var dbProvider = builder.Configuration["Database:Provider"] ?? "Sqlite";
builder.Services.AddDbContext<JyotishDbContext>(options =>
{
    if (string.Equals(dbProvider, "Postgres", StringComparison.OrdinalIgnoreCase))
    {
        var conn = builder.Configuration.GetConnectionString("Postgres")
            ?? throw new InvalidOperationException("ConnectionStrings:Postgres must be configured when Database:Provider=Postgres.");
        options.UseNpgsql(conn);
    }
    else
    {
        var conn = builder.Configuration.GetConnectionString("Sqlite") ?? "Data Source=jyotish_local.db";
        options.UseSqlite(conn);
    }
});

// 2. Auth Service + JWT Bearer
builder.Services.AddSingleton<AuthService>();
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer();

builder.Services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
    .Configure<AuthService>((options, auth) =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateIssuerSigningKey = true,
            ValidateLifetime = true,
            ValidIssuer = auth.Issuer,
            ValidAudience = auth.Audience,
            IssuerSigningKey = auth.SigningKey,
        };
    });

builder.Services.AddAuthorization();

// 3. HttpClient to stateless Python `astro-engine`
var astroBaseUrl = builder.Configuration["AstroEngine:BaseUrl"] ?? "http://127.0.0.1:8000";
builder.Services.AddHttpClient("AstroEngine", client =>
{
    client.BaseAddress = new Uri(astroBaseUrl);
    client.Timeout = TimeSpan.FromSeconds(45);
});

// 4. Background Transit Alert Scheduler
builder.Services.AddHostedService<TransitAlertWorker>();

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin().AllowAnyMethod().AllowAnyHeader());
});

var app = builder.Build();

// Ensure schema exists on startup (EF Core migrations recommended for long-lived prod Postgres)
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<JyotishDbContext>();
    db.Database.EnsureCreated();
}

app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

static Guid? GetUserId(ClaimsPrincipal user)
{
    var sub = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub");
    return Guid.TryParse(sub, out var id) ? id : null;
}

static async Task<IResult> ProxyPostAsync(HttpContext ctx, IHttpClientFactory factory, string path)
{
    using var reader = new StreamReader(ctx.Request.Body);
    var rawJson = await reader.ReadToEndAsync();
    var client = factory.CreateClient("AstroEngine");
    var resp = await client.PostAsync(path, new StringContent(rawJson, Encoding.UTF8, "application/json"));
    var body = await resp.Content.ReadAsStringAsync();
    return Results.Content(body, "application/json", statusCode: (int)resp.StatusCode);
}

static async Task<IResult> ProxyGetAsync(IHttpClientFactory factory, string path)
{
    var client = factory.CreateClient("AstroEngine");
    var resp = await client.GetAsync(path);
    var body = await resp.Content.ReadAsStringAsync();
    return Results.Content(body, "application/json", statusCode: (int)resp.StatusCode);
}

// --- Health & Info ---
app.MapGet("/health", () => Results.Ok(new
{
    status = "ok",
    service = "platform-api",
    version = "2.0.0",
    framework = "ASP.NET Core (.NET 10)",
    databaseProvider = dbProvider,
    astroEngineUrl = astroBaseUrl
}));

// --- Auth Endpoints ---
app.MapPost("/api/v1/auth/register", async (RegisterRequest req, JyotishDbContext db, AuthService auth) =>
{
    var email = req.Email.Trim().ToLowerInvariant();
    if (string.IsNullOrWhiteSpace(email) || req.Password.Length < 6)
        return Results.BadRequest(new { detail = "Valid email and password (min 6 chars) are required." });

    if (await db.Users.AnyAsync(u => u.Email == email))
        return Results.Conflict(new { detail = "An account with this email already exists." });

    var user = new UserEntity
    {
        Email = email,
        DisplayName = string.IsNullOrWhiteSpace(req.DisplayName) ? email.Split('@')[0] : req.DisplayName.Trim(),
        PasswordHash = AuthService.HashPassword(req.Password),
    };
    db.Users.Add(user);
    await db.SaveChangesAsync();

    var token = auth.CreateToken(user);
    return Results.Ok(new { token, user = new { user.Id, user.Email, user.DisplayName, user.PreferredAyanamsa, user.PreferredChartStyle } });
});

app.MapPost("/api/v1/auth/login", async (LoginRequest req, JyotishDbContext db, AuthService auth) =>
{
    var email = req.Email.Trim().ToLowerInvariant();
    var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
    if (user is null || !AuthService.VerifyPassword(req.Password, user.PasswordHash))
        return Results.Unauthorized();

    var token = auth.CreateToken(user);
    return Results.Ok(new { token, user = new { user.Id, user.Email, user.DisplayName, user.PreferredAyanamsa, user.PreferredChartStyle } });
});

app.MapGet("/api/v1/auth/me", async (ClaimsPrincipal user, JyotishDbContext db) =>
{
    var uid = GetUserId(user);
    if (uid is null) return Results.Unauthorized();
    var entity = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == uid.Value);
    return entity is null
        ? Results.NotFound()
        : Results.Ok(new { entity.Id, entity.Email, entity.DisplayName, entity.PreferredAyanamsa, entity.PreferredChartStyle });
}).RequireAuthorization();

// --- Saved Birth Profiles CRUD ---
app.MapGet("/api/v1/profiles", async (ClaimsPrincipal user, JyotishDbContext db) =>
{
    var uid = GetUserId(user);
    if (uid is null) return Results.Unauthorized();
    var profiles = await db.BirthProfiles.AsNoTracking()
        .Where(p => p.UserId == uid.Value)
        .OrderByDescending(p => p.CreatedAt)
        .ToListAsync();
    return Results.Ok(new { profiles });
}).RequireAuthorization();

app.MapPost("/api/v1/profiles", async (BirthProfileInput req, ClaimsPrincipal user, JyotishDbContext db) =>
{
    var uid = GetUserId(user);
    if (uid is null) return Results.Unauthorized();

    var profile = new BirthProfileEntity
    {
        UserId = uid.Value,
        FullName = req.FullName.Trim(),
        Gender = req.Gender,
        BirthDate = req.BirthDate,
        BirthTime = req.BirthTime,
        BirthTimeAccuracy = req.BirthTimeAccuracy ?? "EXACT",
        PlaceName = req.PlaceName,
        Latitude = req.Latitude,
        Longitude = req.Longitude,
        IanaTimezone = req.IanaTimezone,
        Ayanamsa = req.Ayanamsa ?? "LAHIRI",
        NodeType = req.NodeType ?? "TRUE_NODE",
    };
    db.BirthProfiles.Add(profile);
    await db.SaveChangesAsync();
    return Results.Created($"/api/v1/profiles/{profile.Id}", profile);
}).RequireAuthorization();

app.MapDelete("/api/v1/profiles/{id:guid}", async (Guid id, ClaimsPrincipal user, JyotishDbContext db) =>
{
    var uid = GetUserId(user);
    if (uid is null) return Results.Unauthorized();
    var profile = await db.BirthProfiles.FirstOrDefaultAsync(p => p.Id == id && p.UserId == uid.Value);
    if (profile is null) return Results.NotFound();
    db.BirthProfiles.Remove(profile);
    await db.SaveChangesAsync();
    return Results.NoContent();
}).RequireAuthorization();

// --- Remedy Adherence Tracker ---
app.MapGet("/api/v1/remedy-plans", async (ClaimsPrincipal user, JyotishDbContext db) =>
{
    var uid = GetUserId(user);
    if (uid is null) return Results.Unauthorized();
    var plans = await db.RemedyPlans.AsNoTracking()
        .Where(r => r.UserId == uid.Value)
        .OrderByDescending(r => r.CreatedAt)
        .ToListAsync();
    return Results.Ok(new { plans });
}).RequireAuthorization();

app.MapPost("/api/v1/remedy-plans", async (CreateRemedyPlanRequest req, ClaimsPrincipal user, JyotishDbContext db) =>
{
    var uid = GetUserId(user);
    if (uid is null) return Results.Unauthorized();
    var plan = new RemedyPlanEntity
    {
        UserId = uid.Value,
        ProfileId = req.ProfileId,
        Planet = req.Planet,
        Category = req.Category,
        Tradition = req.Tradition ?? "PARASHARI",
        Title = req.Title,
        Instructions = req.Instructions,
        SafetyNote = req.SafetyNote,
        StartDate = req.StartDate ?? DateTime.UtcNow.ToString("yyyy-MM-dd"),
        TargetDays = Math.Clamp(req.TargetDays ?? 40, 1, 365),
    };
    db.RemedyPlans.Add(plan);
    await db.SaveChangesAsync();
    return Results.Created($"/api/v1/remedy-plans/{plan.Id}", plan);
}).RequireAuthorization();

app.MapPost("/api/v1/remedy-plans/{id:guid}/checkin", async (Guid id, ClaimsPrincipal user, JyotishDbContext db) =>
{
    var uid = GetUserId(user);
    if (uid is null) return Results.Unauthorized();
    var plan = await db.RemedyPlans.FirstOrDefaultAsync(r => r.Id == id && r.UserId == uid.Value);
    if (plan is null) return Results.NotFound();

    var today = DateTime.UtcNow.ToString("yyyy-MM-dd");
    if (plan.LastCheckInDate != today)
    {
        plan.CompletedDays += 1;
        plan.LastCheckInDate = today;
        if (plan.CompletedDays >= plan.TargetDays) plan.Status = "COMPLETED";
        await db.SaveChangesAsync();
    }
    return Results.Ok(plan);
}).RequireAuthorization();

app.MapDelete("/api/v1/remedy-plans/{id:guid}", async (Guid id, ClaimsPrincipal user, JyotishDbContext db) =>
{
    var uid = GetUserId(user);
    if (uid is null) return Results.Unauthorized();
    var plan = await db.RemedyPlans.FirstOrDefaultAsync(r => r.Id == id && r.UserId == uid.Value);
    if (plan is null) return Results.NotFound();
    db.RemedyPlans.Remove(plan);
    await db.SaveChangesAsync();
    return Results.NoContent();
}).RequireAuthorization();

// --- Transit Alerts ---
app.MapGet("/api/v1/alerts", async (ClaimsPrincipal user, JyotishDbContext db) =>
{
    var uid = GetUserId(user);
    if (uid is null) return Results.Unauthorized();
    var alerts = await db.TransitAlerts.AsNoTracking()
        .Where(a => a.UserId == uid.Value)
        .OrderByDescending(a => a.CreatedAt)
        .Take(30)
        .ToListAsync();
    return Results.Ok(new { alerts });
}).RequireAuthorization();

app.MapPost("/api/v1/alerts/{id:guid}/read", async (Guid id, ClaimsPrincipal user, JyotishDbContext db) =>
{
    var uid = GetUserId(user);
    if (uid is null) return Results.Unauthorized();
    var alert = await db.TransitAlerts.FirstOrDefaultAsync(a => a.Id == id && a.UserId == uid.Value);
    if (alert is null) return Results.NotFound();
    alert.IsRead = true;
    await db.SaveChangesAsync();
    return Results.Ok(alert);
}).RequireAuthorization();

// --- Server-Side PDF Report Export (QuestPDF) ---
app.MapPost("/api/v1/reports/pdf", async (HttpContext ctx, IHttpClientFactory factory) =>
{
    using var reader = new StreamReader(ctx.Request.Body);
    var rawJson = await reader.ReadToEndAsync();
    var client = factory.CreateClient("AstroEngine");
    var resp = await client.PostAsync("/api/v1/diagnose", new StringContent(rawJson, Encoding.UTF8, "application/json"));
    if (!resp.IsSuccessStatusCode)
    {
        var err = await resp.Content.ReadAsStringAsync();
        return Results.Content(err, "application/json", statusCode: (int)resp.StatusCode);
    }

    var analysisJson = await resp.Content.ReadAsStringAsync();
    var pdfBytes = PdfReportService.GenerateAnalysisPdf(analysisJson);
    return Results.File(pdfBytes, "application/pdf", "jyotish-analysis-report.pdf");
});

// --- Matchmaking with Optional DB Persistence ---
app.MapPost("/api/v1/matchmaking", async (HttpContext ctx, ClaimsPrincipal user, JyotishDbContext db, IHttpClientFactory factory) =>
{
    using var reader = new StreamReader(ctx.Request.Body);
    var rawJson = await reader.ReadToEndAsync();
    var client = factory.CreateClient("AstroEngine");
    var resp = await client.PostAsync("/api/v1/matchmaking", new StringContent(rawJson, Encoding.UTF8, "application/json"));
    var body = await resp.Content.ReadAsStringAsync();

    var uid = GetUserId(user);
    if (resp.IsSuccessStatusCode && uid is not null)
    {
        using var doc = JsonDocument.Parse(body);
        db.MatchmakingRecords.Add(new MatchmakingRecordEntity
        {
            UserId = uid.Value,
            PartnerAName = doc.RootElement.GetProperty("partner_a").GetProperty("label").GetString() ?? "Partner A",
            PartnerBName = doc.RootElement.GetProperty("partner_b").GetProperty("label").GetString() ?? "Partner B",
            TotalScore = doc.RootElement.GetProperty("total_score").GetDouble(),
            Verdict = doc.RootElement.GetProperty("verdict").GetString() ?? "",
            ResultJson = body,
        });
        await db.SaveChangesAsync();
    }

    return Results.Content(body, "application/json", statusCode: (int)resp.StatusCode);
});

app.MapGet("/api/v1/matchmaking/history", async (ClaimsPrincipal user, JyotishDbContext db) =>
{
    var uid = GetUserId(user);
    if (uid is null) return Results.Unauthorized();
    var records = await db.MatchmakingRecords.AsNoTracking()
        .Where(m => m.UserId == uid.Value)
        .OrderByDescending(m => m.CreatedAt)
        .Take(20)
        .ToListAsync();
    return Results.Ok(new { records });
}).RequireAuthorization();

// --- Stateless Proxy Endpoints to Python `astro-engine` ---
app.MapPost("/api/v1/chart", (HttpContext ctx, IHttpClientFactory f) => ProxyPostAsync(ctx, f, "/api/v1/chart"));
app.MapPost("/api/v1/diagnose", (HttpContext ctx, IHttpClientFactory f) => ProxyPostAsync(ctx, f, "/api/v1/diagnose"));
app.MapPost("/api/v1/varshaphal", (HttpContext ctx, IHttpClientFactory f) => ProxyPostAsync(ctx, f, "/api/v1/varshaphal"));
app.MapPost("/api/v1/muhurta", (HttpContext ctx, IHttpClientFactory f) => ProxyPostAsync(ctx, f, "/api/v1/muhurta"));
app.MapPost("/api/v1/prashna", (HttpContext ctx, IHttpClientFactory f) => ProxyPostAsync(ctx, f, "/api/v1/prashna"));
app.MapGet("/api/v1/places/search", (string? q, IHttpClientFactory f) =>
    ProxyGetAsync(f, $"/api/v1/places/search?q={Uri.EscapeDataString(q ?? "")}"));
app.MapGet("/api/v1/meta/systems", (IHttpClientFactory f) => ProxyGetAsync(f, "/api/v1/meta/systems"));
app.MapGet("/api/v1/panchang/today", (double? lat, double? lon, string? tz, IHttpClientFactory f) =>
    ProxyGetAsync(f, $"/api/v1/panchang/today?lat={lat ?? 28.6139}&lon={lon ?? 77.2090}&tz={Uri.EscapeDataString(tz ?? "Asia/Kolkata")}"));

app.Run();

// --- Request DTOs ---
public record RegisterRequest(string Email, string Password, string? DisplayName);
public record LoginRequest(string Email, string Password);
public record BirthProfileInput(
    string FullName,
    string? Gender,
    string BirthDate,
    string BirthTime,
    string? BirthTimeAccuracy,
    string PlaceName,
    double Latitude,
    double Longitude,
    string IanaTimezone,
    string? Ayanamsa,
    string? NodeType);
public record CreateRemedyPlanRequest(
    Guid? ProfileId,
    string Planet,
    string Category,
    string? Tradition,
    string Title,
    string Instructions,
    string? SafetyNote,
    string? StartDate,
    int? TargetDays);
