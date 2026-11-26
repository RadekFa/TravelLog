import { describe, test, expect } from "vitest";
import { initials, initialsAvatar } from "../utils/avatar";

describe("Výchozí avatar z iniciál", () => {
  test("vezme první písmena prvních dvou slov jména", () => {
    expect(initials("Jana Nováková")).toBe("JN");
    expect(initials("Karel Hynek Mácha")).toBe("KH");
    expect(initials("emma2")).toBe("E");
    expect(initials("  ")).toBe("?");
  });

  test("vygeneruje SVG lokálně bez volání cizí služby", () => {
    const url = initialsAvatar("Jana Nováková");
    expect(url.startsWith("data:image/svg+xml")).toBe(true);
    expect(decodeURIComponent(url)).toContain(">JN</text>");
  });

  test("stejné jméno dostane vždy stejnou barvu", () => {
    expect(initialsAvatar("Jana Nováková")).toBe(initialsAvatar("Jana Nováková"));
  });

  test("znaky se zvláštním významem v SVG jsou escapované", () => {
    expect(decodeURIComponent(initialsAvatar("<script> & co"))).toContain(">&lt;&amp;</text>");
  });
});
