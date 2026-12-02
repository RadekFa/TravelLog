import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, test, expect, vi, beforeEach } from "vitest";
import FriendActionButton from "../components/FriendActionButton";
import { LanguageProvider } from "../context/LanguageContext";
import { AlertToastProvider } from "../context/AlertToastContext";
import type { Person } from "../services/socialApi";

const apiMock = vi.hoisted(() => ({
  follow: vi.fn(),
  unfollow: vi.fn(),
  approve: vi.fn(),
  removeFollower: vi.fn(),
  unblock: vi.fn(),
}));

vi.mock('../services/socialApi', () => ({ socialApi: apiMock }));
vi.mock('../context/SettingsContext', () => ({ useSettings: () => ({ settings: { language: 'cs' } }) }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ token: 'token' }) }));
vi.mock('../context/FriendsContext', () => ({ useFriends: () => ({ refreshIncoming: vi.fn() }) }));

const person = (overrides: Partial<Person> = {}): Person => ({
  id: 7, username: 'emma2', fullName: 'Emma Johnson', avatarUrl: null, relation: 'NONE', followsMe: 'NONE' as const, ...overrides,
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

describe("Tlačítko vztahu k cestovateli (sledování jako na Instagramu)", () => {
  beforeEach(() => vi.clearAllMocks());

  test("cizího cestovatele jde sledovat; soukromý účet vrátí žádost", async () => {
    apiMock.follow.mockResolvedValue(person({ relation: 'REQUESTED' }));
    const onChange = renderButton(person());
    fireEvent.click(screen.getByRole('button', { name: /^Sledovat$/ }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ relation: 'REQUESTED' })));
    expect(apiMock.follow).toHaveBeenCalledWith('token', 7);
  });

  test("odeslanou žádost i sledování jde zrušit", async () => {
    apiMock.unfollow.mockResolvedValue(person({ relation: 'NONE' }));
    const { unmount } = render(
      <LanguageProvider><AlertToastProvider>
        <FriendActionButton person={person({ relation: 'REQUESTED' })} onChange={vi.fn()} />
      </AlertToastProvider></LanguageProvider>
    );
    expect(screen.getByText('Požádáno')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Zrušit žádost' }));
    await waitFor(() => expect(apiMock.unfollow).toHaveBeenCalledWith('token', 7));
    unmount();
    renderButton(person({ relation: 'FOLLOWING' }));
    expect(screen.getByText('Sleduješ')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Přestat sledovat' })).toBeInTheDocument();
  });

  test("žádost o sledování mě jde potvrdit nebo odmítnout a toho, kdo mě sleduje, sledovat zpět", async () => {
    apiMock.approve.mockResolvedValue(person({ followsMe: 'APPROVED' }));
    apiMock.removeFollower.mockResolvedValue(person({ followsMe: 'NONE' }));
    const onChange = renderButton(person({ followsMe: 'REQUESTED' }));
    fireEvent.click(screen.getByRole('button', { name: /Potvrdit/ }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ followsMe: 'APPROVED' })));
    expect(apiMock.approve).toHaveBeenCalledWith('token', 7);
    fireEvent.click(screen.getByRole('button', { name: 'Odmítnout' }));
    await waitFor(() => expect(apiMock.removeFollower).toHaveBeenCalledWith('token', 7));
  });

  test("kdo mě sleduje, toho nabídne sledovat zpět", () => {
    renderButton(person({ followsMe: 'APPROVED' }));
    expect(screen.getByRole('button', { name: /Sledovat zpět/ })).toBeInTheDocument();
  });

  test("přestat sledovat přítele vyžaduje potvrzení", async () => {
    apiMock.unfollow.mockResolvedValue(person({ relation: 'NONE', followsMe: 'APPROVED' }));
    const onChange = renderButton(person({ relation: 'FRIEND', followsMe: 'APPROVED' }), vi.fn(), true);
    fireEvent.click(screen.getByRole('button', { name: 'Přestat sledovat' }));
    expect(apiMock.unfollow).not.toHaveBeenCalled();
    expect(screen.getByText('Přestat sledovat emma2? Dál tě může sledovat, ale už nebudete přátelé.')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Přestat sledovat' }).at(-1)!);
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ relation: 'NONE' })));
  });

  test("bez možnosti odebrání jen ukáže, že jde o přítele", () => {
    renderButton(person({ relation: 'FRIEND', followsMe: 'APPROVED' }));
    expect(screen.getByText('Přátelé')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
