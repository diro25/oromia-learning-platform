import jwt from "jsonwebtoken";

const TOKEN_ISSUER = "oromia-learning-platform";
const TOKEN_AUDIENCE = "oromia-learning-platform";

export type AccessTokenService = {
  issue(userId: string): string;
  verify(token: string): string | null;
};

export function createAccessTokenService(secret: string): AccessTokenService {
  if (Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("JWT_ACCESS_SECRET must be at least 32 bytes long.");
  }

  return {
    issue(userId) {
      return jwt.sign({}, secret, {
        algorithm: "HS256",
        audience: TOKEN_AUDIENCE,
        expiresIn: "15m",
        issuer: TOKEN_ISSUER,
        subject: userId
      });
    },
    verify(token) {
      try {
        const payload = jwt.verify(token, secret, {
          algorithms: ["HS256"],
          audience: TOKEN_AUDIENCE,
          issuer: TOKEN_ISSUER
        });

        if (
          typeof payload === "object" &&
          typeof payload.sub === "string" &&
          payload.sub.length > 0
        ) {
          return payload.sub;
        }

        return null;
      } catch {
        return null;
      }
    }
  };
}
