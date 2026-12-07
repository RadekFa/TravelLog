import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, test, expect, vi, beforeEach } from "vitest";
import AccountSettings from "../components/AccountSettings";
import { LanguageProvider } from "../context/LanguageContext";
import { AlertToastProvider } from "../context/AlertToastContext";

const mocks = vi.hoisted(() => ({
  api: { get: vi.fn(), updateProfile: vi.fn(), changePassword: vi.fn(), deleteAccount: vi.fn() },
  updateUser: vi.fn(),
  logout: vi.fn(),
}));

vi.mock('../services/adminApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/adminApi')>()),
  accountApi: mocks.api,
}));
vi.mock('../context/SettingsContext', () => ({ useSettings: () => ({ settings: { language: 'cs' } }) }));
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ token: 'token', updateUser: mocks.updateUser, logout: mocks.logout }),
}));

const account = {
  id: 31, email: 'test@test.com', username: 'test_test', fullName: 'Test Test',
  birthDate: '2000-01-01', registrationYear: 2026, role: 'ROLE_USER', demo: false,
};

const renderSettings = () =>
  render(
    <LanguageProvider>
      <AlertToastProvider>
        <MemoryRouter><AccountSettings /></MemoryRouter>
      </AlertToastProvider>
    </LanguageProvider>
  );

const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("Správa účtu", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.api.get.mockResolvedValue(account);
  });

  test("e-mail nelze měnit, ostatní údaje se načtou do formuláře", async () => {
    renderSettings();
    expect(await screen.findByDisplayValue('test@test.com')).toBeDisabled();
    expect(screen.getByDisplayValue('test_test')).toBeEnabled();
  });

  test("uložení profilu aktualizuje i přihlášeného uživatele", async () => {
    mocks.api.updateProfile.mockResolvedValue({ ...account, username: 'tomas', fullName: 'Tomáš' });
    renderSettings();
    await screen.findByDisplayValue('test_test');

    fill('Uživatelské jméno', 'tomas');
    fill('Celé jméno', 'Tomáš');
    fireEvent.click(screen.getByRole('button', { name: 'Uložit změny' }));

    await waitFor(() => expect(mocks.updateUser).toHaveBeenCalledWith({ username: 'tomas', fullName: 'Tomáš' }));
    expect(mocks.api.updateProfile).toHaveBeenCalledWith('token', { fullName: 'Tomáš', username: 'tomas', birthDate: '2000-01-01' });
  });

  test("neshodná nebo slabá nová hesla se na server vůbec nepošlou", async () => {
    renderSettings();
    await screen.findByDisplayValue('test_test');

    fill('Současné heslo', 'Old12345');
    fill('Nové heslo', 'NewPass123');
    fill('Nové heslo znovu', 'Different123');
    fireEvent.click(screen.getByRole('button', { name: 'Změnit heslo' }));
    expect(await screen.findByText('Nová hesla se neshodují.')).toBeInTheDocument();

    fill('Nové heslo', 'weak');
    fill('Nové heslo znovu', 'weak');
    fireEvent.click(screen.getByRole('button', { name: 'Změnit heslo' }));
    expect(mocks.api.changePassword).not.toHaveBeenCalled();
  });

  test("zrušení účtu po potvrzení heslem uživatele odhlásí", async () => {
    mocks.api.deleteAccount.mockResolvedValue(undefined);
    renderSettings();
    await screen.findByDisplayValue('test_test');

    const deleteButton = screen.getByRole('button', { name: 'Zrušit můj účet' });
    expect(deleteButton).toBeDisabled();
    fill('Pro potvrzení zadej své heslo', 'Correct123');
    fireEvent.click(deleteButton);

    await waitFor(() => expect(mocks.logout).toHaveBeenCalled());
    expect(mocks.api.deleteAccount).toHaveBeenCalledWith('token', 'Correct123');
  });

  test("administrátor si vlastní účet zrušit nemůže", async () => {
    mocks.api.get.mockResolvedValue({ ...account, role: 'ROLE_ADMIN' });
    renderSettings();
    await screen.findByDisplayValue('test_test');
    expect(screen.queryByRole('button', { name: 'Zrušit můj účet' })).toBeNull();
  });

  test("sdílený demo účet: profil jde upravit, heslo ani zrušení účtu ne", async () => {
    mocks.api.get.mockResolvedValue({ ...account, demo: true });
    renderSettings();
    await screen.findByDisplayValue('test_test');
    expect(screen.getByText(/Tohle je sdílený ukázkový účet/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Současné heslo')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Zrušit můj účet' })).toBeNull();
  });
});
