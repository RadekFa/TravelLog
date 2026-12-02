import { render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import YearInReview from "../components/YearInReview";
import type { Trip } from "../context/TripContext";

const trip = (id: number, iso: string, arrivalDate: string, departureDate: string): Trip => ({
  id, country: { isoCode: iso, continent: "EU" }, arrivalDate, departureDate,
  note: "", transportMode: null, photos: [], entries: [], companions: [],
});

const trips = vi.hoisted(() => ({ list: [] as unknown[] }));
vi.mock("../context/TripContext", () => ({ useTrips: () => ({ trips: trips.list }) }));
vi.mock("../context/SettingsContext", () => ({ useSettings: () => ({ settings: { language: "cs" } }) }));

describe("Rok na cestách na profilu", () => {
  beforeEach(() => {
    // prezentace začátkem roku: letos ještě žádná cesta
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-15T10:00:00"));
    trips.list = [
      trip(1, "at", "2025-05-01", "2025-05-04"),
      trip(2, "jp", "2026-10-10", "2026-10-24"),
      trip(3, "de", "2026-03-01", "2026-03-03"),
    ];
  });
  afterEach(() => vi.useRealTimers());

  test("výchozí je poslední rok s cestami a mezi roky jde přepínat", () => {
    render(<LanguageProvider><YearInReview /></LanguageProvider>);
    expect(screen.getByRole("heading", { name: "Rok 2026 na cestách" })).toBeInTheDocument();
    expect(screen.getByText("Tvoje cestování v roce 2026 v číslech.")).toBeInTheDocument();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["2027", "2026", "2025"]);
    expect(screen.getByRole("tab", { name: "2026" })).toHaveAttribute("aria-selected", "true");

    fireEvent.click(screen.getByRole("tab", { name: "2027" }));
    expect(screen.getByRole("heading", { name: "Rok 2027 na cestách" })).toBeInTheDocument();
    expect(screen.getByText("Letos zatím žádná cesta – co takhle nějakou naplánovat?")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "2025" }));
    expect(screen.getByText("Tvoje cestování v roce 2025 v číslech.")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Rakousko" })).toBeInTheDocument();
  });
});
