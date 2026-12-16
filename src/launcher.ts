/**
 * The launcher: decides WHEN the modal opens, and wires vault + session + modal together.
 *
 * Ways to open the modal (all optional, see {@link TolgeePreviewOptions}):
 *   - the address parameter `?tolgee` (removed from the address bar immediately; `?tolgee=0` turns the editor off),
 *   - a keyboard shortcut (default Alt+Shift+T),
 *   - the `open()` method of the returned handle, or the DOM event `tolgee-preview:open`, for a link of the application's own UI,
 *   - automatically, once per page load, when the editor was on before a reload (so that a refresh does not lose the editing mode).
 */
import { createSession } from "./session.js";
import { letAltClickReachTexts } from "./ui/altClick.js";
import { openModal } from "./ui/modal.js";
import { createVault } from "./vault.js";
import { OPEN_EVENT, type I18nAdapter, type TolgeePreviewHandle, type TolgeePreviewOptions } from "./types.js";

const DEFAULT_PREFIX = "tolgee-preview";
const DEFAULT_API_URL = "https://app.tolgee.io";

/** A parsed shortcut: modifiers and the physical key (`KeyboardEvent.code`). */
interface Shortcut {
  alt: boolean;
  shift: boolean;
  ctrl: boolean;
  meta: boolean;
  code: string;
}

/**
 * Parses `Alt+Shift+T` into modifiers and a physical key code.
 * We match `event.code` and not `event.key`: with Option held, a Mac types a symbol (`Option+T` gives `†`), so `key` would never be `t`.
 * @returns `null` when the text does not contain exactly one non-modifier key
 */
export function parseShortcut(text: string): Shortcut | null {
  const shortcut: Shortcut = { alt: false, shift: false, ctrl: false, meta: false, code: "" };
  for (const part of text.split("+").map((p) => p.trim().toLowerCase())) {
    if (part === "alt" || part === "option") shortcut.alt = true;
    else if (part === "shift") shortcut.shift = true;
    else if (part === "ctrl" || part === "control") shortcut.ctrl = true;
    else if (part === "meta" || part === "cmd" || part === "command") shortcut.meta = true;
    else if (part.length === 1 && /[a-z]/.test(part)) shortcut.code = `Key${part.toUpperCase()}`;
    else if (part.length === 1 && /[0-9]/.test(part)) shortcut.code = `Digit${part}`;
    else return null;
  }
  return shortcut.code ? shortcut : null;
}

const matches = (event: KeyboardEvent, s: Shortcut): boolean =>
  event.code === s.code && event.altKey === s.alt && event.shiftKey === s.shift && event.ctrlKey === s.ctrl && event.metaKey === s.meta;

/**
 * Starts the preview editor machinery for one page. Nothing heavy happens here: the Tolgee SDK is only downloaded when
 * the maintainer unlocks the editor.
 * @param adapter bridge to the application's i18n library (see the `./i18next` and `./vue-i18n` entries)
 * @param options see {@link TolgeePreviewOptions}
 */
export function createTolgeePreview(adapter: I18nAdapter, options: TolgeePreviewOptions = {}): TolgeePreviewHandle {
  const prefix = options.storagePrefix ?? DEFAULT_PREFIX;
  const activeKey = `${prefix}-on`;
  const vault = createVault(`${prefix}-vault`);
  const session = createSession(adapter);

  let closeModal: (() => void) | null = null;

  /** Turning off cannot detach the SDK cleanly (DOM observer, listeners): the page is reloaded without it. */
  const turnOff = (): void => {
    localStorage.removeItem(activeKey);
    location.reload();
  };

  const open = (): void => {
    if (closeModal) return; // already open: never stack two dialogs
    closeModal = openModal({
      vault,
      session,
      defaultApiUrl: options.defaultApiUrl ?? DEFAULT_API_URL,
      turnOff,
      onActivated: () => {
        localStorage.setItem(activeKey, "1");
        if (options.altClickThroughOverlays !== false) letAltClickReachTexts();
      },
      onClose: () => {
        closeModal = null;
      },
    });
  };

  // ---- shortcut ---------------------------------------------------------------------------------------------------------------
  const shortcut = options.shortcut === false ? null : parseShortcut(options.shortcut ?? "Alt+Shift+T");
  const onKeydown = (event: KeyboardEvent): void => {
    if (shortcut && matches(event, shortcut)) {
      event.preventDefault();
      open();
    }
  };
  if (shortcut) document.addEventListener("keydown", onKeydown);

  // ---- DOM event ------------------------------------------------------------------------------------------------------------
  document.addEventListener(OPEN_EVENT, open);

  // ---- address parameter ------------------------------------------------------------------------------------------------------
  const param = options.queryParam === false ? null : (options.queryParam ?? "tolgee");
  let openedByParam = false;
  if (param) {
    const url = new URL(location.href);
    const value = url.searchParams.get(param);
    if (value !== null) {
      // Cleaned right away: a bookmark or a shared link must not carry the flag around, and the SPA router never sees it.
      url.searchParams.delete(param);
      history.replaceState(history.state, "", url.pathname + url.search + url.hash);
      if (value === "0") {
        localStorage.removeItem(activeKey);
      } else {
        openedByParam = true;
        open();
      }
    }
  }

  // ---- come back after a reload -----------------------------------------------------------------------------------------------
  if (!openedByParam && options.autoPrompt !== false && localStorage.getItem(activeKey) === "1" && vault.has()) {
    open();
  }

  return {
    open,
    close: () => closeModal?.(),
    isActive: session.isActive,
    destroy: () => {
      document.removeEventListener("keydown", onKeydown);
      document.removeEventListener(OPEN_EVENT, open);
      closeModal?.();
    },
  };
}
