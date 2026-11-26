import { describe, test, expect } from "vitest";
import { formatBytes } from "../utils/format";

describe("Velikost úložiště", () => {
  test("převede bajty na čitelnou jednotku", () => {
    expect(formatBytes(512, "en")).toBe("512 B");
    expect(formatBytes(177772, "en")).toBe("173.6 kB");
    expect(formatBytes(5 * 1024 * 1024, "en")).toBe("5 MB");
    expect(formatBytes(3.5 * 1024 ** 3, "en")).toBe("3.5 GB");
  });

  test("použije desetinnou čárku podle jazyka", () => {
    expect(formatBytes(177772, "cs")).toBe("173,6 kB");
  });
});
