import { render, screen } from "@testing-library/react";
import { describe, test, expect, vi } from "vitest";
import AdminActivityLog from "../components/AdminActivityLog";
import { LanguageProvider } from "../context/LanguageContext";

const apiMock = vi.hoisted(() => ({ actions: vi.fn() }));

vi.mock('../services/adminApi', () => ({ adminApi: apiMock }));
vi.mock('../context/SettingsContext', () => ({ useSettings: () => ({ settings: { language: 'cs' } }) }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ token: 'token' }) }));
vi.mock('../context/AlertToastContext', () => ({ useAlertToast: () => ({ showAlert: vi.fn() }) }));

describe("Záznam akcí administrátorů", () => {
  test("zobrazí akce s přeloženým názvem a čitelným cílem", async () => {
    apiMock.actions.mockResolvedValue({
      page: 0, totalPages: 1, totalElements: 2,
      items: [
        { id: 2, adminUsername: 'admin', action: 'DELETE_USER', targetType: 'USER', targetId: 6, details: 'carlos5', createdAt: '2026-11-26T16:40:00' },
        { id: 1, adminUsername: 'admin', action: 'DELETE_PHOTO', targetType: 'PHOTO', targetId: 1, details: 'emma2 / al', createdAt: '2026-11-26T16:39:00' },
      ],
    });
    render(<LanguageProvider><AdminActivityLog /></LanguageProvider>);

    expect(await screen.findByText('Smazání uživatele')).toBeInTheDocument();
    expect(screen.getByText('carlos5')).toBeInTheDocument();
    expect(screen.getByText('Smazání fotky')).toBeInTheDocument();
    expect(screen.getByText('emma2 / al')).toBeInTheDocument();
  });

  test("bez záznamů zobrazí prázdný stav", async () => {
    apiMock.actions.mockResolvedValue({ page: 0, totalPages: 0, totalElements: 0, items: [] });
    render(<LanguageProvider><AdminActivityLog /></LanguageProvider>);
    expect(await screen.findByText('Zatím nejsou zaznamenané žádné akce.')).toBeInTheDocument();
  });
});
