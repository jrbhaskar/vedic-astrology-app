using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using PlatformApi.Data;

namespace PlatformApi.Services;

public class AuthService
{
    private readonly byte[] _jwtKeyBytes;
    private readonly string _issuer;
    private readonly string _audience;

    public AuthService(IConfiguration config, ILogger<AuthService> logger)
    {
        var configuredSecret = config["Jwt:SigningKey"];
        if (string.IsNullOrWhiteSpace(configuredSecret))
        {
            // Generate CSPRNG ephemeral key for local dev so no secret is ever hardcoded
            _jwtKeyBytes = RandomNumberGenerator.GetBytes(48);
            logger.LogWarning("Jwt:SigningKey is not configured; using an ephemeral dev signing key for this process.");
        }
        else
        {
            _jwtKeyBytes = Encoding.UTF8.GetBytes(configuredSecret);
        }

        _issuer = config["Jwt:Issuer"] ?? "jyotish-platform-api";
        _audience = config["Jwt:Audience"] ?? "jyotish-web-client";
    }

    public SymmetricSecurityKey SigningKey => new(_jwtKeyBytes);
    public string Issuer => _issuer;
    public string Audience => _audience;

    public static string HashPassword(string password)
    {
        var salt = RandomNumberGenerator.GetBytes(16);
        var hash = Rfc2898DeriveBytes.Pbkdf2(password, salt, 100_000, HashAlgorithmName.SHA256, 32);
        return $"{Convert.ToBase64String(salt)}:{Convert.ToBase64String(hash)}";
    }

    public static bool VerifyPassword(string password, string storedHash)
    {
        var parts = storedHash.Split(':', 2);
        if (parts.Length != 2) return false;
        var salt = Convert.FromBase64String(parts[0]);
        var expected = Convert.FromBase64String(parts[1]);
        var actual = Rfc2898DeriveBytes.Pbkdf2(password, salt, 100_000, HashAlgorithmName.SHA256, 32);
        return CryptographicOperations.FixedTimeEquals(actual, expected);
    }

    public string CreateToken(UserEntity user)
    {
        var creds = new SigningCredentials(SigningKey, SecurityAlgorithms.HmacSha256);
        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new Claim(JwtRegisteredClaimNames.Email, user.Email),
            new Claim("display_name", user.DisplayName),
        };

        var token = new JwtSecurityToken(
            issuer: _issuer,
            audience: _audience,
            claims: claims,
            expires: DateTime.UtcNow.AddDays(7),
            signingCredentials: creds);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
