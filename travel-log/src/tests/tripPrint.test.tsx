import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import TripPrintPage from "../pages/TripPrintPage";
import { routeSketch } from "../utils/tripPrint";
import type { Trip, TripEntry } from "../context/TripContext";

const entry = (id: number, date: string, place: string | null, lat: number | null, lng: number | null, extra: Partial<TripEntry> = {}): TripEntry =>
  ({ id, entryDate: date, title: null, text: null, mood: null, placeName: place, latitude: lat, longitude: lng, ...extra });

const trip: Trip = {
  id: 7, country: { isoCode: "is", continent: "EU" }, arrivalDate: "2026-11-14", departureDate: "2026-11-19",
  note: "Polární záře hned druhou noc!", transportMode: "PLANE",
  entries: [
    entry(2, "2026-11-16", "Vík", 63.42, -19.0, { title: "Černá pláž", mood: "AMAZING", text: "Čedičové sloupy." }),
    entry(1, "2026-11-15", "Þingvellir", 64.25, -21.13, { title: "Zlatý okruh", text: "Gejzíry a vodopády." }),
  ],
  photos: [
    { id: 10, url: "/api/files/a.jpg", caption: "Strokkur", createdAt: "2026-11-15T10:00:00", entryId: 1 },
    { id: 11, url: "/api/files/b.jpg", caption: null, createdAt: "2026-11-16T10:00:00", entryId: null },
    { id: 12, url: "/api/files/c.mp4", caption: null, createdAt: "2026-11-16T11:00:00", entryId: null, video: true },
  ],
};

vi.mock("../context/TripContext", () => ({ useTrips: () => ({ trips: [trip], loading: false }) }));
vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ token: "token", user: { username: "emma2", fullName: "Emma Johnson" } }) }));
vi.mock("../context/SettingsContext", () => ({ useSettings: () => ({ settings: { language: "cs", homeCountry: "cz" } }) }));

describe("Tisk deníku cesty", () => {
  test("náčrt trasy: body v pořadí dnů uvnitř plochy, bez dvou míst žádný", () => {
    const sketch = routeSketch(trip.entries)!;
    expect(sketch.points.map((p) => p.label)).toEqual(["Þingvellir", "Vík"]);
    for (const p of sketch.points) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(sketch.width);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(sketch.height);
    }
    // Vík je jižněji, takže v náčrtu níž
    expect(sketch.points[1].y).toBeGreaterThan(sketch.points[0].y);
    expect(routeSketch([trip.entries[0], entry(3, "2026-11-17", "Vík", 63.42, -19.0)])).toBeNull();
    expect(routeSketch([entry(4, "2026-11-15", "Bez polohy", null, null)])).toBeNull();
  });

  const renderPrint = () => render(
    <LanguageProvider>
      <MemoryRouter initialEntries={["/trips/7/print"]}>
        <Routes><Route path="/trips/:id/print" element={<TripPrintPage />} /></Routes>
      </MemoryRouter>
    </LanguageProvider>
  );

  test("výchozí je jedna A4: titulní strana, palubní lístek, dny ve zkratce a tisk tlačítkem", () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    const { container } = renderPrint();
    expect(screen.getByRole("button", { name: "Jedna A4" })).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector(".journal-a4")).not.toBeNull();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Island");
    // v deníku jen křestní jméno
    expect(screen.getByText("Cestoval(a) Emma")).toBeInTheDocument();
    expect(screen.getByText("Polární záře hned druhou noc!")).toBeInTheDocument();
    expect(container.querySelector(".boarding-route")).toHaveTextContent("CZIS");
    const heads = [...container.querySelectorAll(".a4-day-head")].map((h) => h.textContent);
    expect(heads[0]).toMatch(/^Den 2 Neděle 15\. listopadu/);
    expect(heads[1]).toMatch(/^Den 3 Pondělí 16\. listopadu/);
    expect(screen.getByText("Čedičové sloupy.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Vytisknout/ }));
    expect(print).toHaveBeenCalled();
  });

  test("celý deník ukáže zápisky s fotkami a vzpomínky; vybrané fotky jdou z tisku vyřadit", () => {
    const { container } = renderPrint();
    fireEvent.click(screen.getByRole("button", { name: "Celý deník" }));
    expect(container.querySelector(".journal-a4")).toBeNull();
    const days = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(days[0]).toMatch(/^Den 2 Neděle 15\. listopadu/);
    expect(screen.getByText("Strokkur")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Vzpomínky" })).toBeInTheDocument();
    expect(screen.getByText("+ 1 video je jen v aplikaci")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Kudy jsem jel(a)" })).toBeInTheDocument();

    // výběr fotek: vyřazená fotka zmizí z deníku
    fireEvent.click(screen.getByRole("button", { name: "Fotky 2/2" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Strokkur" }));
    expect(screen.getByRole("button", { name: "Fotky 1/2" })).toBeInTheDocument();
    expect(screen.queryByText("Strokkur")).toBeNull();
  });
});
