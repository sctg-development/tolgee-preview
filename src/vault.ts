/**
 * Encrypted storage of the Tolgee API key.
 *
 * WHY: a preview is a PUBLIC site. A Tolgee key stored in clear in `localStorage` could be read by any script running on the
 * page (an XSS, a browser extension). The key is therefore stored ENCRYPTED with a passphrase that is never stored anywhere:
 *
 *   passphrase --PBKDF2-SHA256 (600 000 rounds, random salt)--> AES-256-GCM key --> ciphertext of the API key
 *
 * The passphrase is meant to live in the maintainer's PASSWORD MANAGER: the modal is built as a login form
 * (username = Tolgee URL, password = passphrase) so that the manager can generate, save and fill it.
 *
 * LIMIT: this protects the key "at rest" (disk, backup, a script that only reads `localStorage`). It cannot protect it from a
 * script that runs while the key is unlocked in memory. Advise using a key limited to one project and to translations.
 *
 * The Tolgee URL is NOT secret: it is stored in clear (the unlock form shows it as the "username") and it is bound to the
 * ciphertext as AES-GCM additional data, so nobody can swap it for another server that would receive the key.
 */
import type { TolgeeCredentials } from "./types.js";

/** PBKDF2 rounds (OWASP 2023 for SHA-256). Stored with the vault, so it can be raised later without breaking old vaults. */
const ITERATIONS = 600_000;

/** Shortest accepted passphrase: it is the only protection of the key, and a password manager generates long ones anyway. */
export const MIN_PASSPHRASE_LENGTH = 12;

/** What is written in `localStorage` (JSON). Binary values are base64. */
interface StoredVault {
  /** Format version, for future migrations. */
  v: 1;
  apiUrl: string;
  iterations: number;
  salt: string;
  iv: string;
  /** AES-GCM ciphertext (includes the authentication tag) of the API key. */
  data: string;
}

/** A failure whose message can be shown to the maintainer as is. */
export class VaultError extends Error {}

const enc = new TextEncoder();
const dec = new TextDecoder();

const toBase64 = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string): Uint8Array => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

/**
 * Checks and normalises the URL of the Tolgee server.
 * @param raw what the maintainer typed
 * @returns the URL without trailing slash (e.g. `https://app.tolgee.io`)
 * @throws VaultError when it is not an https URL. `http` is tolerated on localhost only: the key travels in the headers of every request.
 */
export function normalizeApiUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new VaultError("The Tolgee URL is not valid (example: https://app.tolgee.io).");
  }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) {
    throw new VaultError("The Tolgee URL must use https.");
  }
  return url.href.replace(/\/+$/, "");
}

/** Derives the AES key from the passphrase. `extractable: false`: the browser never hands the raw key back to a script. */
async function deriveKey(passphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/** The operations of one vault (one `localStorage` entry). */
export interface Vault {
  /** Is there an encrypted key in this browser? */
  has(): boolean;
  /** The Tolgee URL of the stored vault (not secret), or `null`. */
  readUrl(): string | null;
  /** Removes the encrypted key from this browser. */
  remove(): void;
  /**
   * Encrypts and stores the credentials, replacing any previous vault.
   * The result is decrypted once before being kept: a vault that could not be opened later would be worse than no vault.
   * @throws VaultError on an invalid URL, an empty key or a short passphrase
   */
  save(credentials: TolgeeCredentials, passphrase: string): Promise<void>;
  /**
   * Decrypts the stored key.
   * @returns the credentials (keep them in memory only, never write them back to a storage)
   * @throws VaultError when there is no vault or the passphrase is wrong. AES-GCM authentication cannot tell a wrong passphrase
   * from a corrupted vault, which is exactly what the message says.
   */
  open(passphrase: string): Promise<TolgeeCredentials>;
}

/**
 * Creates the vault bound to one `localStorage` key.
 * @param storageKey `localStorage` key holding the JSON of the vault
 */
export function createVault(storageKey: string): Vault {
  const readStored = (): StoredVault | null => {
    try {
      const parsed = JSON.parse(localStorage.getItem(storageKey) ?? "null") as StoredVault | null;
      return parsed?.v === 1 ? parsed : null;
    } catch {
      return null;
    }
  };

  const vault: Vault = {
    has: () => readStored() !== null,
    readUrl: () => readStored()?.apiUrl ?? null,
    remove: () => localStorage.removeItem(storageKey),

    async save(credentials, passphrase) {
      const apiUrl = normalizeApiUrl(credentials.apiUrl);
      const apiKey = credentials.apiKey.trim();
      if (!apiKey) throw new VaultError("The API key is empty.");
      if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
        throw new VaultError(`The passphrase needs at least ${MIN_PASSPHRASE_LENGTH} characters (let your password manager generate one).`);
      }
      // A fresh salt and IV on every save: an IV must never be reused with the same AES-GCM key.
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveKey(passphrase, salt, ITERATIONS);
      const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(apiUrl) }, key, enc.encode(apiKey));
      const stored: StoredVault = {
        v: 1,
        apiUrl,
        iterations: ITERATIONS,
        salt: toBase64(salt),
        iv: toBase64(iv),
        data: toBase64(new Uint8Array(cipher)),
      };
      localStorage.setItem(storageKey, JSON.stringify(stored));
      // Proof that the vault opens with this very passphrase.
      const check = await vault.open(passphrase);
      if (check.apiKey !== apiKey) {
        vault.remove();
        throw new VaultError("The encrypted key could not be verified: nothing was saved.");
      }
    },

    async open(passphrase) {
      const stored = readStored();
      if (!stored) throw new VaultError("No encrypted key in this browser.");
      try {
        const key = await deriveKey(passphrase, fromBase64(stored.salt), stored.iterations);
        const plain = await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: fromBase64(stored.iv) as BufferSource, additionalData: enc.encode(stored.apiUrl) },
          key,
          fromBase64(stored.data) as BufferSource,
        );
        return { apiUrl: stored.apiUrl, apiKey: dec.decode(plain) };
      } catch {
        throw new VaultError("Wrong passphrase (or the stored key is damaged).");
      }
    },
  };
  return vault;
}
