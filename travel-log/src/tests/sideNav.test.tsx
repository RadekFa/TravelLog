import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import SideNav from "../components/SideNav";

const auth = vi.hoisted(() => ({ role: "ROLE_USER" }));
vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({ user: { username: "emma2", fullName: "Emma Johnson", role: auth.role } }),
}));
vi.mock("../context/SettingsContext", () => ({ useSettings: () => ({ settings: { language: "cs", profilePictureUrl: null } }) }));
vi.mock("../context/FriendsContext", () => ({ useFriends: () => ({ incomingRequests: 3 }) }));

const renderAt = (path: string, onAddTrip = vi.fn()) =>
  render(<LanguageProvider><MemoryRouter initialEntries={[path]}><SideNav onAddTrip={onAddTrip} /></MemoryRouter></LanguageProvider>);

const current = () => screen.getAllByRole("link").filter((link) => link.getAttribute("aria-current") === "page");
// název položky bez čísla v odznaku
const labelOf = (link: HTMLElement) => link.querySelector(".side-nav-label")?.textContent ?? link.textContent;

describe("Postranní panel na počítači", () => {
  test("zobrazí pět sekcí se zprávami, odznak žádostí a vlastní účet", () => {
    renderAt("/map");
    const nav = screen.getByRole("navigation", { name: "Hlavní navigace" });
    expect(within(nav).getAllByRole("link").map(labelOf)).toEqual(
      ["Domů", "Objevovat", "Komunita", "Zprávy", "Hra", "Profil"]);
    expect(within(nav).getByLabelText("Žádosti o sledování: 3")).toHaveTextContent("3");
    expect(within(nav).queryByRole("link", { name: /Admin/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Emma Johnson/ })).toHaveAttribute("href", "/profile");
    expect(current().map((link) => link.textContent)).toEqual(["Domů"]);
  });

  test("všechny záložky sekce svítí jako jedna položka", () => {
    const cases: [string, string][] = [
      ["/passport", "Hra"], ["/achievements", "Hra"], ["/quiz", "Hra"],
      ["/wishlist", "Objevovat"], ["/routes/5", "Objevovat"], ["/country/fr", "Objevovat"], ["/users/4", "Komunita"],
    ];
    for (const [path, active] of cases) {
      const { unmount } = renderAt(path);
      expect(current().map(labelOf)).toEqual([active]);
      unmount();
    }
  });

  test("detail cesty patří pod Domů, nastavení nezvýrazní Profil", () => {
    const { unmount } = renderAt("/trips/7");
    expect(current().map((link) => link.textContent)).toEqual(["Domů"]);
    unmount();
    renderAt("/settings");
    expect(current()).toEqual([screen.getByRole("link", { name: "Nastavení" })]);
  });

  test("tlačítko Přidat cestu otevře formulář, administrátor má navíc administraci", () => {
    auth.role = "ROLE_ADMIN";
    const onAddTrip = vi.fn();
    renderAt("/admin", onAddTrip);
    fireEvent.click(screen.getByRole("button", { name: /Přidat cestu/ }));
    expect(onAddTrip).toHaveBeenCalledTimes(1);
    expect(current().map((link) => link.textContent)).toEqual(["Admin"]);
  });
});
