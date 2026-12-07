import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, test, expect, vi, beforeEach } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import type { WishlistEntry } from "../context/WishlistContext";
import { fulfilledOn, nextDreamMilestone } from "../utils/wishlist";
import Wishlist from "../components/Wishlist";
import WishlistPage from "../pages/WishlistPage";
import WishButton from "../components/WishButton";

const wishMock = vi.hoisted(() => ({
  items: [] as WishlistEntry[],
  codes: new Set<string>(),
  fulfilledCount: 0,
  loading: false,
  toggle: vi.fn(async () => []),
}));

vi.mock('../context/WishlistContext', () => ({ useWishlist: () => wishMock }));
vi.mock('../context/SettingsContext', () => ({ useSettings: () => ({ settings: { language: 'cs' } }) }));
vi.mock('../context/AlertToastContext', () => ({ useAlertToast: () => ({ showAlert: vi.fn() }) }));

const trip = (isoCode: string, arrivalDate: string) => ({ country: { isoCode, continent: 'AS' }, arrivalDate });

describe("Seznam přání – splnění snu", () => {
  test("sen splní jen cesta s příjezdem v den přidání nebo později", () => {
    const item = { countryCode: 'jp', createdAt: '2026-03-15T18:30:00' };
    expect(fulfilledOn(item, [trip('jp', '2024-04-01')])).toBeNull();
    expect(fulfilledOn(item, [trip('jp', '2027-05-01'), trip('jp', '2026-03-15'), trip('kr', '2026-04-01')])).toBe('2026-03-15');
  });

  test("další milník úspěchů za splněné sny", () => {
    expect(nextDreamMilestone(0)).toEqual({ target: 1, remaining: 1 });
    expect(nextDreamMilestone(3)).toEqual({ target: 5, remaining: 2 });
    expect(nextDreamMilestone(5)).toBeNull();
  });
});

const renderUi = (ui: React.ReactNode, path = '/') =>
  render(<LanguageProvider><MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter></LanguageProvider>);

describe("Seznam přání – zobrazení", () => {
  beforeEach(() => {
    wishMock.toggle.mockClear();
    wishMock.items = [];
    wishMock.codes = new Set();
    wishMock.fulfilledCount = 0;
  });

  test("prázdný seznam nabídne procházení států a hod šipkou", () => {
    renderUi(<Wishlist />);
    expect(screen.getByText('Kam tě to táhne?')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Procházet státy/ })).toHaveAttribute('href', '/countries');
    expect(screen.getByRole('link', { name: /Kam příště/ })).toHaveAttribute('href', '/next');
  });

  test("ukáže splněné a čekající sny, pokrok a odebrání ze seznamu", () => {
    wishMock.items = [
      { countryCode: 'jp', createdAt: '2026-01-10T10:00:00', fulfilledOn: '2026-03-15', fulfilled: true },
      { countryCode: 'pe', createdAt: '2026-02-01T10:00:00', fulfilledOn: null, fulfilled: false },
    ];
    wishMock.codes = new Set(['jp', 'pe']);
    wishMock.fulfilledCount = 1;
    renderUi(<WishlistPage />, '/wishlist');

    // stránka v sekci Objevovat: záložky sekce a počet splněných snů v hlavičce
    expect(screen.getByRole('heading', { level: 1, name: 'Seznam přání' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Seznam přání' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('Splněno 1 z 2')).toBeInTheDocument();
    expect(screen.getByText('Japonsko')).toBeInTheDocument();
    expect(screen.getByText(/Ještě 4 splněné sny/)).toBeInTheDocument();
    // čekající sen je v seznamu před splněným
    const names = screen.getAllByRole('link').map((link) => link.getAttribute('href')).filter((href) => href?.startsWith('/country/'));
    expect(names.indexOf('/country/pe')).toBeLessThan(names.indexOf('/country/jp'));

    fireEvent.click(screen.getByRole('button', { name: 'Odebrat ze seznamu přání: Peru' }));
    expect(wishMock.toggle).toHaveBeenCalledWith('pe');
  });

  test("srdíčko přidá stát a zabrání otevření odkazu, ve kterém je", async () => {
    const onNavigate = vi.fn();
    renderUi(<a href="/country/is" onClick={onNavigate}><WishButton isoCode="is" compact /></a>);
    const button = screen.getByRole('button', { name: 'Chci navštívit' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(button);
    await waitFor(() => expect(wishMock.toggle).toHaveBeenCalledWith('is'));
    expect(onNavigate).not.toHaveBeenCalled();
  });
});
