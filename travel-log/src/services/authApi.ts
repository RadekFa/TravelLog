// Veřejná volání přihlašovacího formuláře, která nepotřebují token.
import { API_URL } from '../config/api';

// odpověď přihlášení (token a údaje o uživateli)
export interface LoginResponse {
  token: string;
  id: number;
  email: string;
  role: string;
  username: string;
  fullName: string;
  registrationYear: number;
}

export const authApi = {
  // přihlášení do veřejné ukázky bez hesla; účet převezme jazyk zvolený na úvodní stránce
  async demoLogin(language: string): Promise<LoginResponse> {
    const res = await fetch(`${API_URL}/api/users/demo?language=${encodeURIComponent(language)}`, { method: "POST" });
    if (!res.ok) throw new Error(`Demo login failed: ${res.status}`);
    return res.json();
  },


  // zda je uživatelské jméno volné; e-mail se takto schválně ověřit nedá
  async usernameAvailable(username: string): Promise<boolean> {
    const res = await fetch(`${API_URL}/api/users/username-available?username=${encodeURIComponent(username)}`);
    if (!res.ok) throw new Error(`Username check failed: ${res.status}`);
    const data: { available: boolean } = await res.json();
    return data.available;
  },
};
