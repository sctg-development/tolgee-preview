/**
 * Shared types of the package.
 *
 * The core (vault, modal, Tolgee session) knows nothing about vue-i18n or i18next. Everything that depends on the host
 * application's i18n library goes through the {@link I18nAdapter} interface, so supporting a new library means writing one
 * small adapter and touching nothing else.
 */

/** Credentials of a Tolgee project. They only ever live in memory once decrypted. */
export interface TolgeeCredentials {
  /** Origin of the Tolgee server, without trailing slash (e.g. `https://app.tolgee.io`). Not secret. */
  apiUrl: string;
  /** Project API key or personal access token. SECRET. */
  apiKey: string;
}

/** What Tolgee needs to know about a translated text to make it editable with Alt + click. */
export interface WrapInfo {
  /** Translation key as it exists in the Tolgee project (without namespace prefix). */
  key: string;
  /** Tolgee namespace, or `undefined` when the project keys have none. */
  ns?: string;
  /** The text that is displayed: Tolgee appends invisible markers to it, it never replaces it. */
  translation: string;
  /** Fallback shown in the editor when the key does not exist yet in the project. */
  defaultValue?: string;
}

/**
 * Bridge between the Tolgee session and the i18n library of the host application.
 * Implement it to support another library; the two provided adapters are good examples.
 */
export interface I18nAdapter {
  /** Language currently displayed (e.g. `fr-FR`). Used to start Tolgee on the same language. */
  getLanguage(): string;
  /** Calls `callback` every time the application changes its language, so Tolgee can follow. */
  onLanguageChange(callback: (language: string) => void): void;
  /**
   * Installs a hook that passes EVERY translated text through `wrap`.
   * Called only once the editor is unlocked: until then a visitor's texts go through no Tolgee code at all.
   */
  install(wrap: (info: WrapInfo) => string): void;
  /**
   * Re-renders the texts already on screen so that they carry the Tolgee markers.
   * Without it only texts rendered AFTER the unlock would be clickable.
   */
  refresh(): void | Promise<void>;
}

/** Options shared by every `setup` function of the package. */
export interface TolgeePreviewOptions {
  /**
   * Prefix of the two `localStorage` keys (`<prefix>-vault` and `<prefix>-on`).
   * Change it when several apps share one origin, or to keep an existing vault under its old name.
   * @default "tolgee-preview"
   */
  storagePrefix?: string;
  /** URL proposed in the setup form. @default "https://app.tolgee.io" */
  defaultApiUrl?: string;
  /**
   * Address parameter that opens the modal, e.g. `?tolgee`. It is removed from the address bar right away.
   * `?tolgee=0` turns the editor off. Use `false` to disable.
   * @default "tolgee"
   */
  queryParam?: string | false;
  /**
   * Keyboard shortcut that opens the modal, written like `Alt+Shift+T` (modifiers: Alt, Shift, Ctrl, Meta).
   * The LETTER is matched on the physical key, so it works on every keyboard layout (Option+letter types a symbol on a Mac).
   * Use `false` to disable.
   * @default "Alt+Shift+T"
   */
  shortcut?: string | false;
  /**
   * Set to `false` to keep the modal closed at page load when the editor was on before the reload.
   * By default the unlock prompt reappears once per page load so that editing survives a refresh.
   * @default true
   */
  autoPrompt?: boolean;
  /**
   * While Alt is held, switch off the `a::before` / `a::after` overlays of links so that Alt + click reaches the text under the pointer
   * (cards built with "stretched links" would otherwise always open the title's key). Only active once the editor is on.
   * @default true
   */
  altClickThroughOverlays?: boolean;
}

/**
 * Name of the DOM event that opens the modal: `document.dispatchEvent(new CustomEvent("tolgee-preview:open"))`.
 * It lets any part of the application (a footer link, a menu) open the modal without importing this package or keeping a handle,
 * which matters because the package must stay behind the `__TOLGEE_PREVIEW__` switch.
 */
export const OPEN_EVENT = "tolgee-preview:open";

/** Handle returned by `setupTolgeePreview`: lets the application open the modal from its own UI (a footer link, a menu...). */
export interface TolgeePreviewHandle {
  /** Opens the modal (setup, unlock or "editor is on", depending on the state). */
  open(): void;
  /** Closes the modal. */
  close(): void;
  /** Is the editor running in this page? */
  isActive(): boolean;
  /** Removes the listeners installed by the setup (the editor itself cannot be detached: use the modal's "Turn off"). */
  destroy(): void;
}
