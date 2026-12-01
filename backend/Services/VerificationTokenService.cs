using System.Security.Cryptography;
using System.Text;

namespace backend.Services;

public static class VerificationTokenService
{
    public static string GenerateToken()
    {
        byte[] bytes = RandomNumberGenerator.GetBytes(32);

        return Convert.ToHexString(bytes);
    }

    // Store a digest so the database never needs the bearer token sent in the email link.
    public static string HashToken(string token)
    {
        byte[] bytes = SHA256.HashData(
            Encoding.UTF8.GetBytes(token)
        );

        return Convert.ToHexString(bytes);
    }
}