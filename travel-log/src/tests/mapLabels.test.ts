import { describe, expect, test } from "vitest";
import { placeLabels } from "../utils/mapLabels";

describe("Rozmístění popisků na mapě deníku", () => {
  test("osamocené město má popisek nad špendlíkem", () => {
    const [label] = placeLabels([{ x: 400, y: 200, radius: 11, text: "Praha" }], 800, 380);
    expect(label.side).toBe("above");
  });

  test("dvě blízká města nad sebou dostanou popisky tak, aby se nepřekrývaly", () => {
    const labels = placeLabels([
      { x: 400, y: 200, radius: 11, text: "Dotonbori" },
      { x: 405, y: 212, radius: 11, text: "Fushimi Inari" },
    ], 800, 380);
    expect(labels[0].side).toBe("above");
    expect(labels[1].side).not.toBe("above");
  });

  test("u horního okraje mapy se popisek nepostaví mimo mapu", () => {
    const [label] = placeLabels([{ x: 400, y: 12, radius: 11, text: "Sapporo" }], 800, 380);
    expect(label.side).not.toBe("above");
  });

  test("u pravého okraje se popisek s ukotvením vpravo nepoužije", () => {
    const labels = placeLabels([
      { x: 790, y: 200, radius: 11, text: "Hakodate" },
      { x: 790, y: 180, radius: 11, text: "Aomori" },
    ], 800, 380);
    expect(labels.every((label) => label.side !== "right")).toBe(true);
  });
});
