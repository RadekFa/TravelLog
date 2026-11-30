import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AuthForm from "../components/AuthForm";
import { daysInMonth, passwordStrength, suggestUsername, toIsoDate } from "../utils/authValidation";
import { describe, test, expect, vi, beforeEach } from "vitest";
import { AlertToastProvider } from "../context/AlertToastContext";
import { LanguageProvider } from "../context/LanguageContext";

// jazyk nastavení, který čte skutečný LanguageProvider (testy ho mohou přepnout)
const settingsMock = vi.hoisted(() => ({ language: 'en' }));

// Mockování kontextu a routeru
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ login: vi.fn() })
}));
vi.mock('../context/SettingsContext', () => ({
  useSettings: () => ({ settings: settingsMock })
}));
vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn()
}));

beforeEach(() => {
  settingsMock.language = 'en';
});

// Wrapper, který obalí komponentu do providerů potřebných pro hooky
const AllTheProviders = ({ children }: { children: React.ReactNode }) => {
  return (
    <LanguageProvider>
      <AlertToastProvider>
        {children}
      </AlertToastProvider>
    </LanguageProvider>
  );
};

const customRender = (ui: React.ReactElement) => {
  return render(ui, { wrapper: AllTheProviders });
};

// BLOK 1: PŘIHLÁŠENÍ (3 testy)
describe("AuthForm (režim přihlášení)", () => {
  test("vykreslí pole pro email a heslo", () => {
    customRender(<AuthForm isLogin={true} toggleAuth={vi.fn()} />);
    expect(screen.getByText(/Email Address/i)).toBeInTheDocument();
    expect(screen.getByText(/^Password$/i)).toBeInTheDocument();
  });

  test("nevykreslí pole pro jméno a potvrzení hesla v režimu přihlášení", () => {
    customRender(<AuthForm isLogin={true} toggleAuth={vi.fn()} />);
    expect(screen.queryByText(/Full Name/i)).toBeNull();
    expect(screen.queryByText(/Confirm Password/i)).toBeNull();
  });

  test("zobrazí chybu validace pro prázdné heslo", async () => {
    const { container } = customRender(<AuthForm isLogin={true} toggleAuth={vi.fn()} />);
    
    // Používáme querySelector pro cílený výběr submit tlačítka podle CSS třídy
    const submitButton = container.querySelector('.submit-btn') as HTMLElement;
    fireEvent.click(submitButton); 
    
    await waitFor(() => {
      expect(screen.getAllByText(/Required\./i).length).toBeGreaterThan(0);
    });
  });
});

// BLOK 2: REGISTRACE (2 testy)
describe("AuthForm (režim registrace)", () => {
  test("vykreslí všechna pole potřebná pro registraci (Krok 1)", async () => {
    customRender(<AuthForm isLogin={false} toggleAuth={vi.fn()} />);
    expect(await screen.findByText(/Email Address/i)).toBeInTheDocument();
    expect(await screen.findByText(/Confirm Password/i)).toBeInTheDocument();
  });

  test("zobrazí chybu, pokud se zadaná hesla neshodují", async () => {
    customRender(<AuthForm isLogin={false} toggleAuth={vi.fn()} />);
    
    const inputs = await screen.findAllByPlaceholderText(/••••••••/i);
    const passwordInput = inputs[0]; 
    const confirmInput = inputs[1];  
    
    fireEvent.change(passwordInput, { target: { value: "Heslo123" } });
    fireEvent.change(confirmInput, { target: { value: "Jineheslo123" } });
    
    fireEvent.click(screen.getByRole("button", { name: /Continue/i }));

    await waitFor(() => {
      expect(screen.getByText(/passwords must match/i)).toBeInTheDocument();
    });
  });
});

// BLOK 3: LOKALIZACE (2 testy)
describe("AuthForm (lokalizace)", () => {
  test("v češtině vykreslí české popisky", () => {
    settingsMock.language = 'cs';
    customRender(<AuthForm isLogin={true} toggleAuth={vi.fn()} />);
    expect(screen.getByText(/E-mailová adresa/i)).toBeInTheDocument();
    expect(screen.getByText(/^Heslo$/i)).toBeInTheDocument();
  });

  test("v češtině zobrazí české validační hlášky", async () => {
    settingsMock.language = 'cs';
    const { container } = customRender(<AuthForm isLogin={true} toggleAuth={vi.fn()} />);
    fireEvent.click(container.querySelector('.submit-btn') as HTMLElement);

    await waitFor(() => {
      expect(screen.getAllByText(/Povinné pole\./i).length).toBeGreaterThan(0);
    });
  });
});
// BLOK 4: POMOCNÉ FUNKCE A NOVÉ CHOVÁNÍ POLÍ
describe("AuthForm (pravidla polí)", () => {
  test("síla hesla, návrh uživatelského jména a počet dní v měsíci", () => {
    expect(passwordStrength('')).toBe(0);
    expect(passwordStrength('abcdefgh')).toBe(1);
    expect(passwordStrength('Abcdefg1')).toBe(2);
    expect(passwordStrength('Abcdefghijk1')).toBe(3);
    expect(passwordStrength('Abcdefghij1!')).toBe(4);
    expect(suggestUsername('  Jana Nováková ')).toBe('jana.novakova');
    expect(suggestUsername('Žofie-Marie  Dvořáčková Šťastná')).toBe('zofie-marie.dvoracko');
    expect(daysInMonth(2024, 1)).toBe(29);
    expect(daysInMonth(2025, 1)).toBe(28);
    expect(toIsoDate(new Date(2001, 0, 5, 0, 30))).toBe('2001-01-05');
  });

  test("heslo jde zobrazit a skrýt", () => {
    customRender(<AuthForm isLogin={true} toggleAuth={vi.fn()} />);
    const input = screen.getByLabelText('Password');
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveAttribute('autocomplete', 'current-password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(input).toHaveAttribute('type', 'password');
  });

  test("pravidla hesla se plní průběžně a ukáže se shoda hesel", async () => {
    customRender(<AuthForm isLogin={false} toggleAuth={vi.fn()} />);
    const password = await screen.findByLabelText('Password');
    fireEvent.change(password, { target: { value: 'abc' } });
    expect(screen.getByText('8+ characters').closest('li')).not.toHaveClass('met');
    fireEvent.change(password, { target: { value: 'Abcdefg1' } });
    for (const rule of ['8+ characters', 'an uppercase letter', 'a number']) {
      expect(screen.getByText(rule).closest('li')).toHaveClass('met');
    }
    expect(screen.getByText('fair')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Confirm Password'), { target: { value: 'Abcdefg1' } });
    expect(screen.getByText('Passwords match.')).toBeInTheDocument();
  });

  test("po platném prvním kroku navrhne uživatelské jméno a ověří, že je obsazené", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ available: false }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    customRender(<AuthForm isLogin={false} toggleAuth={vi.fn()} />);
    fireEvent.change(await screen.findByLabelText('Email Address'), { target: { value: 'jana@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Abcdefg1' } });
    fireEvent.change(screen.getByLabelText('Confirm Password'), { target: { value: 'Abcdefg1' } });
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    const name = await screen.findByLabelText('Full Name');
    // pole druhého kroku nejsou hned po přechodu označená jako chybná
    expect(screen.queryByText('Required.')).toBeNull();
    fireEvent.change(name, { target: { value: 'Jana Nováková' } });
    expect(screen.getByLabelText('Username')).toHaveValue('jana.novakova');
    expect(await screen.findByText('This username is already taken.', {}, { timeout: 2000 })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/api/users/username-available?username=jana.novakova'));
    vi.unstubAllGlobals();
  });

  test("špatné přihlašovací údaje ukáže přímo ve formuláři", async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('Invalid email or password.', { status: 401 })));
    const { container } = customRender(<AuthForm isLogin={true} toggleAuth={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Email Address'), { target: { value: ' Jana@Example.com ' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'whatever' } });
    fireEvent.click(container.querySelector('button[type="submit"]') as HTMLElement);
    expect(await screen.findByRole('alert')).toHaveTextContent(/Invalid email or password/i);
    const body = JSON.parse((vi.mocked(fetch).mock.calls[0][1] as RequestInit).body as string);
    expect(body.email).toBe('jana@example.com');
    vi.unstubAllGlobals();
  });
});
