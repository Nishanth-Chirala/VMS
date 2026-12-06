import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem("vms-token")));

  const logout = useCallback(() => {
    localStorage.removeItem("vms-token");
    setUser(null);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => setUser(null);
    window.addEventListener("vms:unauthorized", handleUnauthorized);
    const token = localStorage.getItem("vms-token");
    if (!token) {
      setLoading(false);
      return () => window.removeEventListener("vms:unauthorized", handleUnauthorized);
    }
    api.get("/auth/me")
      .then(({ data }) => setUser(data.user))
      .catch(() => localStorage.removeItem("vms-token"))
      .finally(() => setLoading(false));
    return () => window.removeEventListener("vms:unauthorized", handleUnauthorized);
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    localStorage.setItem("vms-token", data.token);
    setUser(data.user);
  };
  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
