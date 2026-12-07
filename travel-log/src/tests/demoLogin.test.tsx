import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, test, expect, vi, beforeEach } from "vitest";
import AuthForm from "../components/AuthForm";
import { LanguageProvider } from "../context/LanguageContext";

// veřejná ukázka: tlačítko „Vyzkoušet demo“ (zapnuté proměnnou VITE_DEMO)
const mocks = vi.hoisted(() => ({ login: vi.fn(), navigate: vi.fn(), demoLogin: vi.fn() }));
vi.mock("../config/api", () => ({ API_URL: "http://api", DEMO_ENABLED: true }));
vi.mock("../services/authApi", () => ({ authApi: { demoLogin: mocks.demoLogin, usernameAvailable: vi.fn() } }));
vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ login: mocks.login }) }));
vi.mock("../context/SettingsContext", () => ({ useSettings: () => ({ settings: { language: "cs" } }) }));
vi.mock("react-router-dom", () => ({ useNavigate: () => mocks.navigate }));

const renderForm = (isLogin = true) =>
  render(<LanguageProvider><AuthForm isLogin={isLogin} toggleAuth={vi.fn()} /></LanguageProvider>);

describe("Vyzkoušet demo", () => {
  beforeEach(() => vi.clearAllMocks());

  test("přihlásí demo uživatele bez hesla a otevře aplikaci", async () => {
    mocks.demoLogin.mockResolvedValue({
      token: "t", id: 3, email: "emma2@travel.com", role: "ROLE_USER", username: "emma2", fullName: "Emma Johnson", registrationYear: 2019,
    });
    renderForm();
    fireEvent.click(screen.getByRole("button", { name: "Vyzkoušet demo" }));
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith("/map"));
    expect(mocks.demoLogin).toHaveBeenCalledWith("cs");
    expect(mocks.login).toHaveBeenCalledWith(expect.objectContaining({ token: "t", id: 3, username: "emma2" }));
  });

  test("když server neodpoví, ukáže hlášku a tlačítko jde použít znovu", async () => {
    mocks.demoLogin.mockRejectedValue(new Error("HTTP 503"));
    renderForm();
    fireEvent.click(screen.getByRole("button", { name: "Vyzkoušet demo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Ukázku se nepodařilo otevřít");
    expect(screen.getByRole("button", { name: "Vyzkoušet demo" })).toBeEnabled();
    expect(mocks.login).not.toHaveBeenCalled();
  });

  test("při registraci se tlačítko neukazuje", () => {
    renderForm(false);
    expect(screen.queryByRole("button", { name: "Vyzkoušet demo" })).toBeNull();
  });
});
