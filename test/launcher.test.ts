import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTolgeePreview, parseShortcutForTest } from "./helpers.js";
import type { I18nAdapter } from "../src/types.js";

const adapter: I18nAdapter = {
  getLanguage: () => "fr",
  onLanguageChange: () => {},
  install: () => {},
  refresh: () => {},
};

const modal = () => document.querySelector(".tgp-root");

describe("launcher", () => {
  beforeEach(() => {
    localStorage.clear();
    history.replaceState(null, "", "/page");
  });
  afterEach(() => {
    document.querySelectorAll(".tgp-root").forEach((n) => n.remove());
  });

  it("opens the setup form on ?tolgee and cleans the address", () => {
    history.replaceState(null, "", "/page?tolgee&x=1#h");
    const handle = createTolgeePreview(adapter);
    expect(modal()).not.toBeNull();
    expect(location.pathname + location.search + location.hash).toBe("/page?x=1#h");
    expect(document.querySelector("input[autocomplete=new-password]")).not.toBeNull();
    handle.destroy();
    expect(modal()).toBeNull();
  });

  it("stays closed without trigger, and opens through the handle (once, never stacked)", () => {
    const handle = createTolgeePreview(adapter);
    expect(modal()).toBeNull();
    handle.open();
    handle.open();
    expect(document.querySelectorAll(".tgp-root")).toHaveLength(1);
    handle.close();
    expect(modal()).toBeNull();
    handle.destroy();
  });

  it("opens on the keyboard shortcut, matched on the physical key", () => {
    const handle = createTolgeePreview(adapter);
    document.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyT", key: "†", altKey: true, shiftKey: true }));
    expect(modal()).not.toBeNull();
    handle.destroy();
  });

  it("keeps the API key out of password managers' reach and exposes a username/password pair", () => {
    const handle = createTolgeePreview(adapter);
    handle.open();
    const key = document.querySelector<HTMLInputElement>("input[name=tolgee-api-key]")!;
    expect(key.getAttribute("autocomplete")).toBe("off");
    expect(key.hasAttribute("data-1p-ignore")).toBe(true);
    expect(document.querySelector("input[autocomplete=username]")).not.toBeNull();
    handle.destroy();
  });

  it("opens on the DOM event, and stops listening once destroyed", () => {
    const handle = createTolgeePreview(adapter);
    document.dispatchEvent(new CustomEvent("tolgee-preview:open"));
    expect(modal()).not.toBeNull();
    handle.destroy();
    document.dispatchEvent(new CustomEvent("tolgee-preview:open"));
    expect(modal()).toBeNull();
  });

  it("closes on Escape", () => {
    const handle = createTolgeePreview(adapter);
    handle.open();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(modal()).toBeNull();
    handle.destroy();
  });

  it("?tolgee=0 clears the 'on' flag and opens nothing", () => {
    localStorage.setItem("tolgee-preview-on", "1");
    history.replaceState(null, "", "/?tolgee=0");
    const handle = createTolgeePreview(adapter);
    expect(localStorage.getItem("tolgee-preview-on")).toBeNull();
    expect(modal()).toBeNull();
    handle.destroy();
  });

  it("shows the unlock prompt again after a reload when the editor was on and a vault exists", () => {
    localStorage.setItem("tolgee-preview-on", "1");
    localStorage.setItem("tolgee-preview-vault", JSON.stringify({ v: 1, apiUrl: "https://t.example.org", iterations: 1, salt: "", iv: "", data: "" }));
    const handle = createTolgeePreview(adapter);
    expect(document.querySelector("input[autocomplete=current-password]")).not.toBeNull();
    handle.destroy();
  });

  it("parses shortcuts", () => {
    expect(parseShortcutForTest("Alt+Shift+T")).toMatchObject({ alt: true, shift: true, code: "KeyT" });
    expect(parseShortcutForTest("Ctrl+9")).toMatchObject({ ctrl: true, code: "Digit9" });
    expect(parseShortcutForTest("Alt+Enter")).toBeNull();
    expect(parseShortcutForTest("Alt")).toBeNull();
  });
});

void vi;
