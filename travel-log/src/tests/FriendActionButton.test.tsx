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
  removeFollower: vi.fn(),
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

describe("Tlačítko vztahu k cestovateli (sledování)", () => {
  beforeEach(() => vi.clearAllMocks());

  test("cizího cestovatele jde sledovat", async () => {
    apiMock.sendRequest.mockResolvedValue(person({ relation: 'REQUEST_SENT', requestId: 3 }));
    const onChange = renderButton(person());

    fireEvent.click(screen.getByRole('button', { name: /^Sledovat$/ }));

    await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ relation: 'REQUEST_SENT' })));
    expect(apiMock.sendRequest).toHaveBeenCalledWith('token', 7);
  });

  test("toho, kdo mě sleduje, jde sledovat zpět nebo odebrat ze sledujících", async () => {
    apiMock.acceptRequest.mockResolvedValue(person({ relation: 'FRIEND' }));
    apiMock.removeFollower.mockResolvedValue(person({ relation: 'NONE' }));
    const onChange = renderButton(person({ relation: 'REQUEST_RECEIVED', requestId: 12 }));

    fireEvent.click(screen.getByRole('button', { name: 'Odebrat ze sledujících' }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ relation: 'NONE' })));
    expect(apiMock.removeFollower).toHaveBeenCalledWith('token', 7);

    fireEvent.click(screen.getByRole('button', { name: /Sledovat zpět/ }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ relation: 'FRIEND' })));
    expect(apiMock.acceptRequest).toHaveBeenCalledWith('token', 12);
  });

  test("jednostranné sledování jde zrušit", async () => {
    apiMock.removeFriend.mockResolvedValue(person({ relation: 'NONE' }));
    const onChange = renderButton(person({ relation: 'REQUEST_SENT', requestId: 5 }));
    expect(screen.getByText('Sleduješ')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Přestat sledovat' }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ relation: 'NONE' })));
    expect(apiMock.removeFriend).toHaveBeenCalledWith('token', 7);
  });

  test("přestat sledovat přítele vyžaduje potvrzení a druhá strana dál sleduje", async () => {
    apiMock.removeFriend.mockResolvedValue(person({ relation: 'REQUEST_RECEIVED', requestId: 9 }));
    const onChange = renderButton(person({ relation: 'FRIEND' }), vi.fn(), true);

    fireEvent.click(screen.getByRole('button', { name: 'Přestat sledovat' }));
    expect(apiMock.removeFriend).not.toHaveBeenCalled();
    expect(screen.getByText('Přestat sledovat emma2? Dál tě může sledovat, ale už nebudete přátelé.')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Přestat sledovat' }).at(-1)!);
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ relation: 'REQUEST_RECEIVED' })));
    expect(apiMock.removeFriend).toHaveBeenCalledWith('token', 7);
  });

  test("bez možnosti odebrání jen ukáže, že jde o přítele", () => {
    renderButton(person({ relation: 'FRIEND' }));
    expect(screen.getByText('Přátelé')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
