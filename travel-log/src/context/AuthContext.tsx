import React, { createContext, useState, useContext, useEffect } from "react";
import type { ReactNode } from "react";

// 1. Definice typu pro data uživatele - PŘIDÁNO pole role
export interface UserData {
  id: number;
  email: string;
  username: string;
  fullName: string;
  registrationYear: number;
  role: string; // ROLE_USER nebo ROLE_ADMIN
  avatar?: string;
  token?: string;
}

interface AuthContextType {
  isAuthenticated: boolean;
  user: UserData | null;
  token: string | null;
  login: (userData: UserData) => void;
  // aktualizuje uložené údaje uživatele (např. po úpravě profilu), token zůstává
  updateUser: (changes: Partial<UserData>) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// okamžik vypršení JWT tokenu v ms (claim exp), null pokud ho nelze přečíst
const tokenExpiry = (token: string): number | null => {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
};

const isTokenValid = (token: string | null): token is string => {
  const expiry = token ? tokenExpiry(token) : null;
  return expiry !== null && expiry > Date.now();
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // prošlé přihlášení z minulé návštěvy se rovnou zahodí
  const [token, setToken] = useState<string | null>(() => {
    const saved = localStorage.getItem("token");
    if (isTokenValid(saved)) return saved;
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    return null;
  });
  const [user, setUser] = useState<UserData | null>(() => {
    const savedUser = localStorage.getItem("user");
    return token && savedUser ? JSON.parse(savedUser) : null;
  });

  const isAuthenticated = !!token;

  // ve chvíli, kdy token vyprší, uživatele odhlásíme (jinak by API vracelo jen chyby 401)
  useEffect(() => {
    if (!token) return;
    const expiry = tokenExpiry(token);
    if (expiry === null) return;
    const timer = setTimeout(() => {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      setToken(null);
      setUser(null);
    }, Math.max(0, expiry - Date.now()));
    return () => clearTimeout(timer);
  }, [token]);

  const login = (userData: UserData) => {
    if (userData.token) {
      localStorage.setItem("token", userData.token);
      localStorage.setItem("user", JSON.stringify(userData));

      setToken(userData.token);
      setUser(userData);
    }
  };

  const updateUser = (changes: Partial<UserData>) => {
    setUser((current) => {
      if (!current) return current;
      const updated = { ...current, ...changes };
      localStorage.setItem("user", JSON.stringify(updated));
      return updated;
    });
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, user, token, login, updateUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};