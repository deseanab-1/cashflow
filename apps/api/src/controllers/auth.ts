import crypto from "crypto";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";

const prisma = new PrismaClient();
const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const REFRESH_COOKIE_NAME = "refreshToken";


export const register: RequestHandler = async (req, res) => {
  try {
    const rawEmail = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!validateEmail(rawEmail)) return res.status(422).json({ message: "Invalid email format" });
    if (password.length < 6) {
      return res.status(422).json({ message: "Password must be at least 6 characters" });
    }

    const existingUser = await prisma.user.findUnique({ where: { email: rawEmail } });
    if (existingUser) return res.status(409).json({ message: "An account with this email already exists" });

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: {
        email: rawEmail,
        passwordHash: hashedPassword,
      },
    });

    if (!user) {
      console.error('Create user failed')
      throw new Error('Registration failed');
    }

    console.log('Registration succesful!');

  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Registration failed" });
  }

  return res.status(201).json({ message: "User registered successfully" });
};

export const login: RequestHandler = async (req, res) => {
  try {
    const rawEmail = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!validateEmail(rawEmail)) return res.status(422).json({ message: "Invalid email format" });
    if (!password) return res.status(422).json({ message: "Password is required" });

    console.log('Raw email: ', rawEmail)
    const user = await prisma.user.findUnique({ where: { email: rawEmail } });
    console.log('user', user);
    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    console.log('Password + user Pass hash', password, user.passwordHash);
    console.log('isMatch', isMatch);
    if (!isMatch) return res.status(401).json({ message: "Invalid credentials" });

    const jti = crypto.randomUUID();
    await prisma.user.update({
      where: { id: user.id },
      data: {
        refreshTokens: { push: jti },
      },
    });

    const refreshToken = signRefreshToken(user.id, jti);
    setRefreshCookie(res, refreshToken);

    const token = signAccessToken(user);

    return res.json({
      token,
      refreshToken,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Login failed" });
  }
};

export const refresh: RequestHandler = async (req, res) => {
  try {
    const secret = process.env.JWT_REFRESH_SECRET;
    if (!secret) throw new Error("JWT_REFRESH_SECRET is not set");

    const refreshToken = readRefreshTokenFromRequest(req);

    if (!refreshToken) {
      return res.status(401).json({ message: "Refresh token missing" });
    }

    let decoded: jwt.JwtPayload;
    try {
      decoded = jwt.verify(refreshToken, secret, {
        issuer: "cashflow-api",
        audience: "cashflow-web",
      }) as jwt.JwtPayload;
    } catch {
      return res.status(401).json({ message: "Invalid or expired refresh token" });
    }

    if (decoded.typ !== "refresh" || typeof decoded.sub !== "string" || typeof decoded.jti !== "string") {
      return res.status(401).json({ message: "Invalid refresh token" });
    }

    const user = await prisma.user.findUnique({ where: { id: decoded.sub } });
    if (!user || !user.refreshTokens.includes(decoded.jti)) {
      return res.status(401).json({ message: "Refresh token revoked or unknown" });
    }

    const newJti = crypto.randomUUID();
    await prisma.user.update({
      where: { id: user.id },
      data: {
        refreshTokens: user.refreshTokens.filter((t) => t !== decoded.jti).concat(newJti),
      },
    });

    const nextRefresh = signRefreshToken(user.id, newJti);
    setRefreshCookie(res, nextRefresh);

    const token = signAccessToken(user);

    return res.json({
      token,
      refreshToken: nextRefresh,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Refresh failed" });
  }
};

/** Revokes the current refresh session server-side and clears the cookie. Drop the access token on the client. */
export const logout: RequestHandler = async (req, res) => {
  try {
    const secret = process.env.JWT_REFRESH_SECRET;
    const refreshToken = readRefreshTokenFromRequest(req);

    clearRefreshCookie(res);

    if (!refreshToken || !secret) {
      return res.status(204).send();
    }

    try {
      const decoded = jwt.verify(refreshToken, secret, {
        issuer: "cashflow-api",
        audience: "cashflow-web",
      }) as jwt.JwtPayload;

      if (
        decoded.typ === "refresh" &&
        typeof decoded.sub === "string" &&
        typeof decoded.jti === "string"
      ) {
        const user = await prisma.user.findUnique({ where: { id: decoded.sub } });
        if (user?.refreshTokens.includes(decoded.jti)) {
          await prisma.user.update({
            where: { id: user.id },
            data: {
              refreshTokens: user.refreshTokens.filter((t) => t !== decoded.jti),
            },
          });
        }
      }
    } catch {
      // Expired or bogus token — cookie already cleared; nothing to revoke in DB.
    }

    return res.status(204).send();
  } catch (error) {
    console.log(error);
    clearRefreshCookie(res);
    return res.status(500).json({ message: "Logout failed" });
  }
};

const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

export const forgotPassword: RequestHandler = async (req, res) => {
  try {
    const rawEmail = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (!validateEmail(rawEmail)) {
      return res.status(422).json({ message: "Invalid email format" });
    }

    const genericMessage = "If an account with that email exists, a password reset link has been generated.";
    const user = await prisma.user.findUnique({ where: { email: rawEmail } });
    if (!user) {
      return res.status(200).json({ message: genericMessage });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetTokenHash: tokenHash,
        resetTokenExpiresAt: expiresAt,
      },
    });

    const frontendOrigin =
      (process.env.CORS_ORIGINS ?? "http://localhost:5173").split(",")[0].trim() || "http://localhost:5173";
    const resetUrl = `${frontendOrigin}/reset-password?token=${rawToken}`;
    console.log(`[forgot-password] Reset link for ${user.email}: ${resetUrl}`);

    if (process.env.NODE_ENV !== "production") {
      return res.status(200).json({
        message: genericMessage,
        resetUrl,
        resetToken: rawToken,
      });
    }

    return res.status(200).json({ message: genericMessage });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Could not process password reset request" });
  }
};

export const resetPassword: RequestHandler = async (req, res) => {
  try {
    const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!token) {
      return res.status(422).json({ message: "Reset token is required" });
    }
    if (password.length < 6) {
      return res.status(422).json({ message: "Password must be at least 6 characters" });
    }

    const tokenHash = hashResetToken(token);
    const user = await prisma.user.findFirst({
      where: {
        resetTokenHash: tokenHash,
        resetTokenExpiresAt: { gt: new Date() },
      },
    });

    if (!user) {
      return res.status(400).json({ message: "Invalid or expired reset token" });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: hashedPassword,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
        refreshTokens: [],
      },
    });

    return res.status(200).json({ message: "Password has been reset successfully" });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Could not reset password" });
  }
};

function hashResetToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function accessTokenTtlSeconds(): number {
  const n = Number(process.env.ACCESS_TOKEN_TTL_SECONDS ?? 900);
  return Number.isFinite(n) && n > 0 ? n : 900;
}

function refreshTokenTtlDays(): number {
  const n = Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 30);
  return Number.isFinite(n) && n > 0 ? n : 30;
}

function signAccessToken(user: { id: string; email: string }) {
  const jwtSecret = process.env.JWT_ACCESS_SECRET;
  if (!jwtSecret) throw new Error("JWT_ACCESS_SECRET is not set");

  return jwt.sign(
    { sub: user.id, email: user.email },
    jwtSecret,
    {
      expiresIn: accessTokenTtlSeconds(),
      issuer: "cashflow-api",
      audience: "cashflow-web",
    },
  );
}

function signRefreshToken(userId: string, jti: string) {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) throw new Error("JWT_REFRESH_SECRET is not set");

  return jwt.sign(
    { sub: userId, jti, typ: "refresh" },
    secret,
    {
      expiresIn: `${refreshTokenTtlDays()}d`,
      issuer: "cashflow-api",
      audience: "cashflow-web",
    },
  );
}

function cookieBaseOptions() {
  const secure = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? ("none" as const) : ("lax" as const),
    path: "/",
  };
}

function setRefreshCookie(res: Parameters<RequestHandler>[1], refreshToken: string) {
  const maxAge = refreshTokenTtlDays() * 24 * 60 * 60 * 1000;
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...cookieBaseOptions(),
    maxAge,
  });
}

function clearRefreshCookie(res: Parameters<RequestHandler>[1]) {
  res.clearCookie(REFRESH_COOKIE_NAME, cookieBaseOptions());
}

function readRefreshTokenFromRequest(req: Parameters<RequestHandler>[0]): string | undefined {
  if (typeof req.cookies?.[REFRESH_COOKIE_NAME] === "string") {
    return req.cookies[REFRESH_COOKIE_NAME];
  }
  if (typeof req.body?.refreshToken === "string") {
    return req.body.refreshToken;
  }
  return undefined;
}

function validateEmail(email: string): boolean {
  return emailRegex.test(email);
}
