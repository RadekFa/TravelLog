// Veřejná volání přihlašovacího formuláře, která nepotřebují token.
import { API_URL } from '../config/api';

export const authApi = {
  // zda je uživatelské jméno volné; e-mail se takto schválně ověřit nedá
  async usernameAvailable(username: string): Promise<boolean> {
    const res = await fetch(`${API_URL}/api/users/username-available?username=${encodeURIComponent(username)}`);
    if (!res.ok) throw new Error(`Username check failed: ${res.status}`);
    const data: { available: boolean } = await res.json();
    return data.available;
  },
};
