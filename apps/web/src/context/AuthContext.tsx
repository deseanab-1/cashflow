import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

interface ForgotPasswordResult {
  message: string;
  resetUrl?: string;
  resetToken?: string;
}

interface AuthContextValue {
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<string>;
  logout: () => Promise<void>;
  forgotPassword: (email: string) => Promise<ForgotPasswordResult>;
  resetPassword: (token: string, password: string) => Promise<string>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
          method: "POST",
          credentials: "include",
        });
        if (!active) return;
        if (res.ok) {
          const data = await res.json();
          if (typeof data?.token === "string") {
            setAccessToken(data.token);
          }
        }
      } catch {
        // API unreachable or no active session
      } finally {
        if (active) setIsLoading(false);
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, password }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || typeof data?.token !== "string") {
      throw new Error(data?.message || "Invalid email or password");
    }

    setAccessToken(data.token);
  }, []);

  const register = useCallback(async (email: string, password: string): Promise<string> => {
    const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message || "Registration failed");
    }

    return data?.message || "User registered successfully";
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } finally {
      setAccessToken(null);
    }
  }, []);

  const forgotPassword = useCallback(async (email: string): Promise<ForgotPasswordResult> => {
    const res = await fetch(`${API_BASE_URL}/api/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message || "Could not request password reset");
    }

    return {
      message: data?.message || "If an account with that email exists, a password reset link has been generated.",
      resetUrl: typeof data?.resetUrl === "string" ? data.resetUrl : undefined,
      resetToken: typeof data?.resetToken === "string" ? data.resetToken : undefined,
    };
  }, []);

  const resetPassword = useCallback(async (token: string, password: string): Promise<string> => {
    const res = await fetch(`${API_BASE_URL}/api/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message || "Could not reset password");
    }

    return data?.message || "Password has been reset successfully";
  }, []);

  return (
    <AuthContext.Provider
      value={{
        accessToken,
        isAuthenticated: Boolean(accessToken),
        isLoading,
        login,
        register,
        logout,
        forgotPassword,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
