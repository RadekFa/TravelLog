import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, test, expect, vi, beforeEach } from "vitest";
import FriendActionButton from "../components/FriendActionButton";
import { LanguageProvider } from "../context/LanguageContext";
import { AlertToastProvider } from "../context/AlertToastContext";
import type { Person } from "../services/socialApi";

const apiMock = vi.hoisted(() => ({
  sendRequest: vi.fn(),
  acceptRequest: vi.fn(),
  deleteRequest: vi.fn(),
  removeFriend: vi.fn(),
}));

vi.mock('../services/socialApi', () => ({ socialApi: apiMock }));
vi.mock('../context/SettingsContext', () => ({ useSettings: () => ({ settings: { language: 'cs' } }) }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ token: 'token' }) }));
vi.mock('../context/FriendsContext', () => ({ useFriends: () => ({ refreshIncoming: vi.fn() }) }));

const person = (overrides: Partial<Person> = {}): Person => ({
  id: 7, username: 'emma2', fullName: 'Emma Johnson', avatarUrl: null, relation: 'NONE', requestId: null, ...overrides,
});

const renderButton = (p: Person, onChange = vi.fn(), allowRemove = false) => {
  render(
    <LanguageProvider>
      <AlertToastProvider>
        <FriendActionButton person={p} onChange={onChange} allowRemove={allowRemove} />
      </AlertToastProvider>
    </LanguageProvider>
  );
  return onChange;
};

describe("Tlačítko vztahu k cestovateli", () => {
  beforeEach(() => vi.clearAllMocks());

  test("cizímu cestovateli pošle žádost o přátelství", async () => {
    apiMock.sendRequest.mockResolvedValue(person({ relation: 'REQUEST_SENT', requestId: 3 }));
    const onChange = renderButton(person());

    fireEvent.click(screen.getByRole('button', { name: /Přidat přítele/ }));

    await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ relation: 'REQUEST_SENT' })));
    expect(apiMock.sendRequest).toHaveBeenCalledWith('token', 7);
  });

  test("u přijaté žádosti nabídne přijetí i odmítnutí", async () => {
    apiMock.deleteRequest.mockResolvedValue(undefined);
    const onChange = renderButton(person({ relation: 'REQUEST_RECEIVED', requestId: 12 }));

    expect(screen.getByRole('button', { name: /Přijmout/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Odmítnout/ }));

    await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ relation: 'NONE', requestId: null })));
    expect(apiMock.deleteRequest).toHaveBeenCalledWith('token', 12);
  });

  test("odeslanou žádost lze zrušit", () => {
    renderButton(person({ relation: 'REQUEST_SENT', requestId: 5 }));
    expect(screen.getByText('Žádost odeslána')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Zrušit žádost' })).toBeInTheDocument();
  });

  test("odebrání přítele vyžaduje potvrzení", async () => {
    apiMock.removeFriend.mockResolvedValue(undefined);
    const onChange = renderButton(person({ relation: 'FRIEND' }), vi.fn(), true);

    fireEvent.click(screen.getByRole('button', { name: 'Odebrat z přátel' }));
    expect(apiMock.removeFriend).not.toHaveBeenCalled();
    expect(screen.getByText('Odebrat uživatele emma2 z přátel?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ano' }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ relation: 'NONE' })));
    expect(apiMock.removeFriend).toHaveBeenCalledWith('token', 7);
  });

  test("bez možnosti odebrání jen ukáže, že jde o přítele", () => {
    renderButton(person({ relation: 'FRIEND' }));
    expect(screen.getByText('Přátelé')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
