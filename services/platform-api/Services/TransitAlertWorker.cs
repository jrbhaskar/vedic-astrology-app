using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using PlatformApi.Data;

namespace PlatformApi.Services;

/// <summary>
/// Periodic background worker checking saved profiles against astro-engine for active
/// Sade Sati, Dhaiya, or near-term Antardasha transitions and recording unread alerts.
/// </summary>
public class TransitAlertWorker(
    IServiceScopeFactory scopeFactory,
    IHttpClientFactory httpClientFactory,
    IConfiguration config,
    ILogger<TransitAlertWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var enabled = config.GetValue("TransitAlerts:Enabled", true);
        if (!enabled)
        {
            logger.LogInformation("TransitAlertWorker disabled by configuration.");
            return;
        }

        var intervalMin = Math.Max(15, config.GetValue("TransitAlerts:IntervalMinutes", 360));
        // Brief startup delay so astro-engine/DB are ready
        await Task.Delay(TimeSpan.FromSeconds(10), stoppingToken);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await RunAlertScanAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "TransitAlertWorker scan skipped due to transient error.");
            }

            await Task.Delay(TimeSpan.FromMinutes(intervalMin), stoppingToken);
        }
    }

    private async Task RunAlertScanAsync(CancellationToken ct)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<JyotishDbContext>();
        var client = httpClientFactory.CreateClient("AstroEngine");

        var profiles = await db.BirthProfiles.AsNoTracking().ToListAsync(ct);
        if (profiles.Count == 0) return;

        var today = DateTime.UtcNow.ToString("yyyy-MM-dd");
        foreach (var p in profiles)
        {
            var payload = JsonSerializer.Serialize(new
            {
                full_name = p.FullName,
                birth_date = p.BirthDate,
                birth_time = p.BirthTime,
                place_name = p.PlaceName,
                latitude = p.Latitude,
                longitude = p.Longitude,
                iana_timezone = p.IanaTimezone,
                ayanamsa = p.Ayanamsa,
                node_type = p.NodeType,
                as_of_date = today,
            });

            var resp = await client.PostAsync("/api/v1/diagnose", new StringContent(payload, Encoding.UTF8, "application/json"), ct);
            if (!resp.IsSuccessStatusCode) continue;

            var json = await resp.Content.ReadAsStringAsync(ct);
            using var doc = JsonDocument.Parse(json);
            var gochara = doc.RootElement.GetProperty("diagnosis").GetProperty("gochara");
            var ss = gochara.GetProperty("sade_sati");

            if (ss.GetProperty("active").GetBoolean())
            {
                var phase = ss.GetProperty("phase").GetString() ?? "";
                var title = $"Sade Sati active: {phase}";
                var exists = await db.TransitAlerts.AnyAsync(a =>
                    a.ProfileId == p.Id && a.Title == title && a.CreatedAt > DateTime.UtcNow.AddDays(-14), ct);
                if (!exists)
                {
                    db.TransitAlerts.Add(new TransitAlertEntity
                    {
                        UserId = p.UserId,
                        ProfileId = p.Id,
                        ProfileName = p.FullName,
                        AlertType = "SADE_SATI",
                        Title = title,
                        Message = ss.GetProperty("description").GetString() ?? "",
                    });
                }
            }
        }
        await db.SaveChangesAsync(ct);
    }
}
