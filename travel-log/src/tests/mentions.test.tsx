import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useState } from "react";
import { describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import MentionInput from "../components/MentionInput";
import MentionText from "../components/MentionText";
import { activeMention, insertMention, splitMentions } from "../utils/mentions";
import type { Person } from "../services/socialApi";

const person = (id: number, username: string, fullName: string | null = null): Person =>
  ({ id, username, fullName, avatarUrl: null, relation: "FRIEND", followsMe: 'NONE' as const });

const api = vi.hoisted(() => ({ mentionCandidates: vi.fn() }));
vi.mock("../services/reactionsApi", () => ({ reactionsApi: api }));
vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ token: "token" }) }));
vi.mock("../context/SettingsContext", () => ({ useSettings: () => ({ settings: { language: "cs" } }) }));

describe("Označení – text", () => {
  test("rozpozná rozepsané označení jen na začátku slova", () => {
    expect(activeMention("Ahoj @em", 8)).toEqual({ start: 5, query: "em" });
    expect(activeMention("@", 1)).toEqual({ start: 0, query: "" });
    expect(activeMention("ema@trav", 8)).toBeNull();
    expect(activeMention("@ema hotovo", 11)).toBeNull();
  });

  test("vloží jméno místo rozepsaného a přidá mezeru", () => {
    expect(insertMention("Ahoj @em", 8, 5, "emma2")).toEqual({ value: "Ahoj @emma2 ", caret: 12 });
    expect(insertMention("@e jak se máš", 2, 0, "emma2")).toEqual({ value: "@emma2 jak se máš", caret: 7 });
  });

  test("odkaz dostane jen označený uživatel, tečka na konci věty se k jménu nepočítá", () => {
    const parts = splitMentions("Díky @emma2 a @nikdo, uvidíme se s @hans3.", [{ id: 3, username: "emma2" }, { id: 4, username: "hans3" }]);
    expect(parts).toEqual([
      { text: "Díky " }, { text: "@emma2", userId: 3 }, { text: " a @nikdo, uvidíme se s " }, { text: "@hans3", userId: 4 }, { text: "." },
    ]);
    render(<MemoryRouter><p><MentionText text="Ahoj @emma2!" mentions={[{ id: 3, username: "emma2" }]} /></p></MemoryRouter>);
    expect(screen.getByRole("link", { name: "@emma2" })).toHaveAttribute("href", "/users/3");
  });
});

const Field = () => {
  const [value, setValue] = useState("");
  return <MentionInput tripId={7} value={value} onChange={setValue} aria-label="Komentář" />;
};

describe("Označení – pole komentáře", () => {
  test("po „@“ nabídne lidi, šipkami vybere a Enter vloží jméno místo odeslání", async () => {
    const all = [person(1, "admin"), person(3, "emma2", "Emma Johnson"), person(4, "hans3")];
    api.mentionCandidates.mockImplementation(async (_t: string, _trip: number, q: string) =>
      all.filter((p) => p.username.includes(q)).map((p) => ({ person: p, canSee: true })));
    render(<LanguageProvider><Field /></LanguageProvider>);
    const input = screen.getByRole("combobox", { name: "Komentář" });
    fireEvent.change(input, { target: { value: "Super @", selectionStart: 7 } });
    expect(await screen.findByRole("listbox", { name: "Koho označit" })).toBeInTheDocument();
    expect(api.mentionCandidates).toHaveBeenCalledWith("token", 7, "");
    expect(screen.getAllByRole("option")).toHaveLength(3);

    fireEvent.change(input, { target: { value: "Super @em", selectionStart: 9 } });
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(1));
    expect(api.mentionCandidates).toHaveBeenLastCalledWith("token", 7, "em");
    fireEvent.change(input, { target: { value: "Super @", selectionStart: 7 } });
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(3));
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(screen.getAllByRole("option")[1]).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(input).toHaveValue("Super @emma2 ");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  test("hledá i podle celého jména, kdo cestu nevidí, má poznámku; Escape nabídku zavře a bez shody se nic neukáže", async () => {
    api.mentionCandidates.mockImplementation(async (_t: string, _trip: number, q: string) =>
      q === "müll" ? [{ person: person(4, "hans3", "Hans Müller"), canSee: false }] : []);
    render(<LanguageProvider><Field /></LanguageProvider>);
    const input = screen.getByRole("combobox", { name: "Komentář" });
    fireEvent.change(input, { target: { value: "@müll", selectionStart: 5 } });
    expect(await screen.findByRole("option", { name: /hans3/ })).toHaveTextContent("cestu zatím nevidí – upozornění dostane bez obsahu");
    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.change(input, { target: { value: "@xyz", selectionStart: 4 } });
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  });
});
