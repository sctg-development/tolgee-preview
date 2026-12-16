import { beforeEach, describe, expect, it } from "vitest";
import { MIN_PASSPHRASE_LENGTH, VaultError, createVault, normalizeApiUrl } from "../src/vault.js";

const KEY = "test-vault";
const PASS = "a-long-enough-passphrase";

describe("vault", () => {
  beforeEach(() => localStorage.clear());

  it("round-trips the credentials and never stores the key in clear", async () => {
    const vault = createVault(KEY);
    await vault.save({ apiUrl: "https://tolgee.example.org/", apiKey: "tgpak_secret" }, PASS);
    expect(vault.has()).toBe(true);
    expect(localStorage.getItem(KEY)).not.toContain("tgpak_secret");
    expect(await vault.open(PASS)).toEqual({ apiUrl: "https://tolgee.example.org", apiKey: "tgpak_secret" });
  });

  it("rejects a wrong passphrase", async () => {
    const vault = createVault(KEY);
    await vault.save({ apiUrl: "https://tolgee.example.org", apiKey: "k" }, PASS);
    await expect(vault.open("another-passphrase-x")).rejects.toBeInstanceOf(VaultError);
  });

  it("refuses to open when the URL was swapped in storage (URL is bound to the ciphertext)", async () => {
    const vault = createVault(KEY);
    await vault.save({ apiUrl: "https://tolgee.example.org", apiKey: "k" }, PASS);
    const stored = JSON.parse(localStorage.getItem(KEY)!);
    stored.apiUrl = "https://evil.example.org";
    localStorage.setItem(KEY, JSON.stringify(stored));
    await expect(vault.open(PASS)).rejects.toBeInstanceOf(VaultError);
  });

  it("validates input", async () => {
    const vault = createVault(KEY);
    await expect(vault.save({ apiUrl: "https://t.example.org", apiKey: "  " }, PASS)).rejects.toThrow(/empty/);
    await expect(vault.save({ apiUrl: "https://t.example.org", apiKey: "k" }, "x".repeat(MIN_PASSPHRASE_LENGTH - 1))).rejects.toThrow(/at least/);
    expect(vault.has()).toBe(false);
  });

  it("keeps vaults with different keys apart", async () => {
    await createVault("a").save({ apiUrl: "https://t.example.org", apiKey: "k" }, PASS);
    expect(createVault("b").has()).toBe(false);
  });
});

describe("normalizeApiUrl", () => {
  it("accepts https and http on localhost only", () => {
    expect(normalizeApiUrl(" https://app.tolgee.io/// ")).toBe("https://app.tolgee.io");
    expect(normalizeApiUrl("http://localhost:8080")).toBe("http://localhost:8080");
    expect(() => normalizeApiUrl("http://app.tolgee.io")).toThrow(/https/);
    expect(() => normalizeApiUrl("nope")).toThrow(/not valid/);
  });
});
