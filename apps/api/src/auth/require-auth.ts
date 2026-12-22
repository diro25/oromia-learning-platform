import type { RequestHandler } from "express";

export type AuthenticatedAccountStatus =
  | "ACTIVE"
  | "PENDING_GUARDIAN_CONSENT"
  | "SUSPENDED";

export type RequireAuthDependencies = {
  verifyToken: (token: string) => string | null;
  getAccountStatus: (
    userId: string
  ) => Promise<AuthenticatedAccountStatus | null>;
};

export function createRequireAuth({
  verifyToken,
  getAccountStatus
}: RequireAuthDependencies): RequestHandler {
  return async (request, response, next) => {
    const authorization = request.header("authorization");
    const match = authorization?.match(/^Bearer ([^\s]+)$/i);

    if (!match) {
      response.status(401).json({ error: "AUTHENTICATION_REQUIRED" });
      return;
    }

    const userId = verifyToken(match[1]);
    if (!userId) {
      response.status(401).json({ error: "INVALID_ACCESS_TOKEN" });
      return;
    }

    try {
      const status = await getAccountStatus(userId);

      if (!status) {
        response.status(401).json({ error: "INVALID_ACCESS_TOKEN" });
        return;
      }

      if (status === "PENDING_GUARDIAN_CONSENT") {
        response.status(403).json({ error: "GUARDIAN_CONSENT_REQUIRED" });
        return;
      }

      if (status !== "ACTIVE") {
        response.status(403).json({ error: "ACCOUNT_NOT_ACTIVE" });
        return;
      }

      request.auth = { userId };
      next();
    } catch (error) {
      next(error);
    }
  };
}
