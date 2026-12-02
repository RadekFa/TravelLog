import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import FriendActionButton from "../components/FriendActionButton";
import PageHeader from "../components/PageHeader";
import type { Person } from "../services/socialApi";

const social = vi.hoisted(() => ({ unblock: vi.fn() }));
vi.mock("../services/socialApi", () => ({ socialApi: social }));
vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ token: "token" }) }));
vi.mock("../context/SettingsContext", () => ({ useSettings: () => ({ settings: { language: "cs" } }) }));
vi.mock("../context/FriendsContext", () => ({ useFriends: () => ({ refreshIncoming: vi.fn() }) }));
vi.mock("../context/AlertToastContext", () => ({ useAlertToast: () => ({ showAlert: vi.fn() }) }));

const blocked: Person = { id: 7, username: "bob", fullName: null, avatarUrl: null, relation: "BLOCKED", followsMe: 'NONE' as const };

describe("Blokování a návrat zpět", () => {
  test("u zablokovaného cestovatele nabídne odblokování místo žádosti o přátelství", async () => {
    social.unblock.mockResolvedValue({ ...blocked, relation: "NONE" });
    const onChange = vi.fn();
    render(<LanguageProvider><FriendActionButton person={blocked} onChange={onChange} /></LanguageProvider>);
    expect(screen.getByText("Zablokováno")).toBeInTheDocument();
    expect(screen.queryByText("Přidat přítele")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Odblokovat" }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith({ ...blocked, relation: "NONE" }));
    expect(social.unblock).toHaveBeenCalledWith("token", 7);
  });

  test("bez historie v aplikaci vede tlačítko zpět na záložní stránku", () => {
    render(
      <LanguageProvider>
        <MemoryRouter initialEntries={["/settings"]}>
          <Routes>
            <Route path="/settings" element={<PageHeader title="Nastavení" back fallback="/profile" />} />
            <Route path="/profile" element={<p>Profil</p>} />
          </Routes>
        </MemoryRouter>
      </LanguageProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: /zpět/i }));
    expect(screen.getByText("Profil")).toBeInTheDocument();
  });
});
