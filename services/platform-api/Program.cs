using System.Text;

var builder = WebApplication.CreateBuilder(args);

var astroBaseUrl = builder.Configuration["AstroEngine:BaseUrl"] ?? "http://127.0.0.1:8000";
builder.Services.AddHttpClient("AstroEngine", client =>
{
    client.BaseAddress = new Uri(astroBaseUrl);
    client.Timeout = TimeSpan.FromSeconds(30);
});

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin().AllowAnyMethod().AllowAnyHeader());
});

var app = builder.Build();
app.UseCors();

app.MapGet("/health", () => Results.Ok(new
{
    status = "ok",
    service = "platform-api",
    framework = "ASP.NET Core (.NET 10)",
    astroEngineUrl = astroBaseUrl
}));

// Proxy gateway endpoints forwarding stateless calculation requests to Python `astro-engine`
// Phase 2 expands these handlers with PostgreSQL persistence (EF Core + Npgsql), Auth, PDF Jobs, and Transit Alerts.
app.MapPost("/api/v1/diagnose", async (HttpContext ctx, IHttpClientFactory factory) =>
{
    using var reader = new StreamReader(ctx.Request.Body);
    var rawJson = await reader.ReadToEndAsync();
    var client = factory.CreateClient("AstroEngine");
    var resp = await client.PostAsync("/api/v1/diagnose", new StringContent(rawJson, Encoding.UTF8, "application/json"));
    var body = await resp.Content.ReadAsStringAsync();
    return Results.Content(body, "application/json", statusCode: (int)resp.StatusCode);
});

app.MapPost("/api/v1/matchmaking", async (HttpContext ctx, IHttpClientFactory factory) =>
{
    using var reader = new StreamReader(ctx.Request.Body);
    var rawJson = await reader.ReadToEndAsync();
    var client = factory.CreateClient("AstroEngine");
    var resp = await client.PostAsync("/api/v1/matchmaking", new StringContent(rawJson, Encoding.UTF8, "application/json"));
    var body = await resp.Content.ReadAsStringAsync();
    return Results.Content(body, "application/json", statusCode: (int)resp.StatusCode);
});

app.MapGet("/api/v1/places/search", async (string? q, IHttpClientFactory factory) =>
{
    var client = factory.CreateClient("AstroEngine");
    var resp = await client.GetAsync($"/api/v1/places/search?q={Uri.EscapeDataString(q ?? "")}");
    var body = await resp.Content.ReadAsStringAsync();
    return Results.Content(body, "application/json", statusCode: (int)resp.StatusCode);
});

app.MapGet("/api/v1/meta/systems", async (IHttpClientFactory factory) =>
{
    var client = factory.CreateClient("AstroEngine");
    var resp = await client.GetAsync("/api/v1/meta/systems");
    var body = await resp.Content.ReadAsStringAsync();
    return Results.Content(body, "application/json", statusCode: (int)resp.StatusCode);
});

app.Run();
