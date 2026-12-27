// Keeps "who is logged in" in one place and shares it with every component (React Context).
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { api, authToken, TOKEN_KEY } from "./api";
import type { Me } from "./types";

interface AuthValue {
  user: Me | null;
  login: (username: string, password: string) => Promise<void>;
  register: (name: string, username: string, password: string, contact: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>; // re-read credits etc. after something changed
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  // True while we check a saved token, so pages do not treat the user as logged out too early.
  const [loading, setLoading] = useState(authToken.exists);

  // If the server rejects the token, forget the user (protected pages then go to /login).
  useEffect(() => authToken.onRejected(() => setUser(null)), []);

  const refreshUser = useCallback(async () => {
    if (!authToken.exists()) {
      setUser(null);
      return;
    }
    try {
      const data = await api<{ user: Me }>("/me");
      setUser(data.user);
    } catch {
      // A rejected token is handled above. Other errors (server unreachable) keep the user logged in.
    }
  }, []);

  // When the page opens, load the user for the saved token (if there is one).
  useEffect(() => {
    refreshUser().finally(() => setLoading(false));
  }, [refreshUser]);

  // All tabs share the saved token. If another tab logs in or out, reload so this one matches.
  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === TOKEN_KEY) window.location.reload();
    }
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  async function login(username: string, password: string) {
    const data = await api<{ token: string; user: Me }>("/login", { method: "POST", body: { username, password } });
    authToken.set(data.token);
    setUser(data.user);
  }

  async function register(name: string, username: string, password: string, contact: string) {
    const data = await api<{ token: string; user: Me }>("/register", {
      method: "POST",
      body: { name, username, password, contact },
    });
    authToken.set(data.token);
    setUser(data.user);
  }

  function logout() {
    // Tell the server to delete the token. api() reads the token right away, before we clear it below.
    api("/logout", { method: "POST" }).catch(() => {}); // if this fails, the token still expires later
    authToken.clear();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, login, register, logout, refreshUser }}>
      {loading ? <p className="muted">Loading...</p> : children}
    </AuthContext.Provider>
  );
}

/** Hook used by components: const { user, logout } = useAuth(); */
export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}
