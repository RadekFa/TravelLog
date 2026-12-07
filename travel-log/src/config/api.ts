// Adresa backendu. Výchozí hodnota slouží pro lokální vývoj,
// pro jiné prostředí se nastaví proměnnou VITE_API_URL (soubor .env).
export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8080';

// veřejná ukázka: na přihlašovací stránce je tlačítko „Vyzkoušet demo“ (backend musí mít zapnutý demo režim)
export const DEMO_ENABLED = import.meta.env.VITE_DEMO === 'true';
