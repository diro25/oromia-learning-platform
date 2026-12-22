import { Router, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import { env } from "../../config/env.js";
import { validateBody } from "../../middleware/validate.js";
import { loginSchema, registerSchema } from "./auth.schema.js";
import {
  loginUser,
  logoutSession,
  refreshSession,
  registerStudent,
  verifyGuardianConsent,
} from "./auth.service.js";

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === "test" ? 1000 : 25,
  standardHeaders: true,
  legacyHeaders: false,
});

function setRefreshCookie(res: Response, token: string) {
  res.cookie("refreshToken", token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/v1/auth",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

authRouter.post(
  "/register",
  authLimiter,
  validateBody(registerSchema),
  async (req, res, next) => {
    try {
      const result = await registerStudent(req.body);
      setRefreshCookie(res, result.refreshToken);
      res.status(201).json({
        accessToken: result.accessToken,
        user: result.user,
        ...(result.devConsentToken
          ? { devConsentToken: result.devConsentToken }
          : {}),
      });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  "/login",
  authLimiter,
  validateBody(loginSchema),
  async (req, res, next) => {
    try {
      const result = await loginUser(req.body);
      setRefreshCookie(res, result.refreshToken);
      res.json({ accessToken: result.accessToken, user: result.user });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post("/refresh", async (req, res, next) => {
  try {
    const result = await refreshSession(req.cookies?.refreshToken);
    setRefreshCookie(res, result.refreshToken);
    res.json({ accessToken: result.accessToken, user: result.user });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/logout", async (req, res, next) => {
  try {
    await logoutSession(req.cookies?.refreshToken);
    res.clearCookie("refreshToken", { path: "/api/v1/auth" });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

authRouter.post("/guardian-consent/:token", async (req, res, next) => {
  try {
    const result = await verifyGuardianConsent(String(req.params.token));
    res.json(result);
  } catch (err) {
    next(err);
  }
});
