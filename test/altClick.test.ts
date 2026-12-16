import { describe, expect, it } from "vitest";
import { letAltClickReachTexts } from "../src/ui/altClick.js";

describe("letAltClickReachTexts", () => {
  it("toggles a class on <html> while Alt is held, resets on blur, and installs once", () => {
    letAltClickReachTexts();
    letAltClickReachTexts();
    expect(document.querySelectorAll("style").length).toBe(1);
    const root = document.documentElement;
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Alt" }));
    expect(root.classList.contains("tgp-alt")).toBe(true);
    window.dispatchEvent(new KeyboardEvent("keyup", { key: "Alt" }));
    expect(root.classList.contains("tgp-alt")).toBe(false);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Alt" }));
    window.dispatchEvent(new Event("blur"));
    expect(root.classList.contains("tgp-alt")).toBe(false);
  });
});
