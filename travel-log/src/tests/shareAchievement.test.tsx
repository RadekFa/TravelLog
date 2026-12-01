import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import ShareAchievementDialog from "../components/ShareAchievementDialog";
import type { Achievement } from "../services/gamificationApi";

vi.mock("../context/SettingsContext", () => ({ useSettings: () => ({ settings: { language: "cs" } }) }));

const achievement = (overrides: Partial<Achievement> = {}): Achievement => ({
  code: "first_step", type: "TOTAL_COUNTRIES", unlocked: true, requirementValue: 1, currentValue: 1,
  earnedAt: "2026-11-01T10:00:00", holdersPercent: 40, sharedAt: null, shareNote: null, ...overrides,
});

const renderDialog = (a: Achievement, handlers = { onShare: vi.fn(async () => {}), onUnshare: vi.fn(async () => {}), onClose: vi.fn() }) => {
  render(<LanguageProvider><ShareAchievementDialog achievement={a} {...handlers} /></LanguageProvider>);
  return handlers;
};

describe("Sdílení úspěchu do Aktivity", () => {
  test("nesdílený úspěch jde sdílet s popiskem", async () => {
    const handlers = renderDialog(achievement());
    expect(screen.getByRole("dialog", { name: "První krok" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Zrušit sdílení" })).toBeNull();
    fireEvent.change(screen.getByLabelText("Popisek (nepovinný)"), { target: { value: " Konečně! " } });
    expect(screen.getByText("10 / 280")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sdílet do Aktivity" }));
    await waitFor(() => expect(handlers.onShare).toHaveBeenCalledWith("Konečně!"));
    expect(handlers.onClose).toHaveBeenCalled();
  });

  test("u sdíleného úspěchu jde upravit popisek nebo sdílení zrušit", async () => {
    const handlers = renderDialog(achievement({ sharedAt: "2026-11-02T10:00:00", shareNote: "Polsko!" }));
    expect(screen.getByLabelText("Popisek (nepovinný)")).toHaveValue("Polsko!");
    expect(screen.getByRole("button", { name: "Uložit popisek" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Zrušit sdílení" }));
    await waitFor(() => expect(handlers.onUnshare).toHaveBeenCalled());
  });
});
