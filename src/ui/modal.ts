/**
 * The modal of the editor, written with plain DOM calls (no framework) so that it is identical in a Vue and in a React app.
 *
 * Three states:
 *   setup   nothing stored yet (or "change"): Tolgee URL + API key + a passphrase that will encrypt the key
 *   unlock  a key is stored encrypted: only the passphrase is asked
 *   active  the editor runs in this page
 *
 * PASSWORD MANAGERS (1Password, Apple Passwords, Chrome/Edge, Bitwarden...). Both forms are real <form> elements shaped as a login:
 *   username = the Tolgee URL   autocomplete="username"
 *   password = the passphrase   autocomplete="new-password" when it is created (the manager offers to GENERATE and SAVE it),
 *                               autocomplete="current-password" when it is asked (the manager FILLS it)
 * The API key is also a password-looking field but it is NOT a login: `autocomplete="off"` plus the `data-*` flags of the main
 * managers keep it out of their save/fill logic, otherwise they would offer to store the API key as the password of the URL.
 *
 * SECURITY: texts coming from outside (error messages, the stored URL) are only ever set with `textContent` / `.value`,
 * never as HTML.
 */
import { MIN_PASSPHRASE_LENGTH, VaultError, normalizeApiUrl, type Vault } from "../vault.js";
import type { Session } from "../session.js";
import { injectStyles } from "./styles.js";

/** What the modal needs from the rest of the package. */
export interface ModalDeps {
  vault: Vault;
  session: Session;
  /** URL proposed when nothing is stored yet. */
  defaultApiUrl: string;
  /** Turns the editor off for good (the launcher clears its flag and reloads the page). */
  turnOff(): void;
  /** Called once the editor is running (the launcher remembers it for the next reload). */
  onActivated(): void;
  /** Called when the modal is dismissed. */
  onClose(): void;
}

type Mode = "setup" | "unlock" | "active";

/** Creates an element with attributes and children in one call; keeps the rendering code below readable. */
function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | boolean> = {},
  ...children: (Node | string | null)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value === false) continue;
    el.setAttribute(name, value === true ? "" : value);
  }
  for (const child of children) {
    if (child !== null) el.append(child);
  }
  return el;
}

/**
 * Opens the modal. Only one instance should exist at a time: the launcher guarantees it.
 * @returns a function that closes it
 */
export function openModal(deps: ModalDeps): () => void {
  injectStyles();
  const { vault, session } = deps;

  // ---- state ---------------------------------------------------------------------------------------------------------------
  let mode: Mode = session.isActive() ? "active" : vault.has() ? "unlock" : "setup";
  let error = "";
  let busy = false;
  let confirmingDelete = false;
  /** The URL is not secret: keep what was typed across re-renders (a failed attempt must not make the maintainer retype it). */
  let draftUrl: string | null = null;
  const previouslyFocused = document.activeElement as HTMLElement | null;

  // ---- skeleton (built once; `render` only replaces the body) ----------------------------------------------------------------
  const body = h("div");
  const closeButton = h("button", { type: "button", class: "tgp-close", "aria-label": "Close" }, "✕");
  const card = h(
    "div",
    { class: "tgp-card" },
    closeButton,
    h("h2", { id: "tgp-title" }, "Tolgee editor (preview)"),
    h("p", { class: "tgp-muted" }, "The API key is stored encrypted in this browser; the passphrase is never stored (keep it in your password manager)."),
    body,
  );
  const root = h("div", { class: "tgp-root", role: "dialog", "aria-modal": "true", "aria-labelledby": "tgp-title" }, card);

  const close = (): void => {
    document.removeEventListener("keydown", onKeydown, true);
    root.remove();
    previouslyFocused?.focus?.();
    deps.onClose();
  };
  closeButton.addEventListener("click", close);
  // `mousedown` on the backdrop only: a text selection that ends outside the card must not close the modal.
  root.addEventListener("mousedown", (event) => {
    if (event.target === root) close();
  });

  /** Escape closes; Tab is kept inside the card (the page behind must not receive focus while the modal is open). */
  function onKeydown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = Array.from(card.querySelectorAll<HTMLElement>("input, button:not(:disabled)"));
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
  document.addEventListener("keydown", onKeydown, true);

  // ---- helpers -------------------------------------------------------------------------------------------------------------
  const button = (label: string, kind: "primary" | "secondary" | "danger", onClick?: () => void, type: "button" | "submit" = "button") => {
    const el = h("button", { type, class: `tgp-btn${kind === "secondary" ? "" : ` tgp-${kind}`}` }, label);
    if (busy) el.disabled = true;
    if (onClick) el.addEventListener("click", onClick);
    return el;
  };

  /** Shows what went wrong; a VaultError is already worded for the maintainer, anything else (network, Tolgee) is shown as is. */
  const fail = (e: unknown): void => {
    error = e instanceof VaultError ? e.message : `Tolgee could not be started: ${e instanceof Error ? e.message : String(e)}`;
  };

  /** Runs an async action with the busy flag and the error display. */
  async function guarded(action: () => Promise<void>): Promise<void> {
    busy = true;
    error = "";
    render();
    try {
      await action();
    } catch (e) {
      fail(e);
    } finally {
      busy = false;
      render();
    }
  }

  const apiUrlValue = (): string => draftUrl ?? vault.readUrl() ?? deps.defaultApiUrl;

  // ---- actions -------------------------------------------------------------------------------------------------------------
  const unlock = (passphrase: string) =>
    guarded(async () => {
      await session.activate(await vault.open(passphrase));
      deps.onActivated();
      mode = "active";
    });

  const save = (url: string, apiKey: string, passphrase: string) =>
    guarded(async () => {
      const apiUrl = normalizeApiUrl(url);
      await vault.save({ apiUrl, apiKey }, passphrase);
      await session.activate({ apiUrl, apiKey: apiKey.trim() });
      deps.onActivated();
      mode = "active";
    });

  const startSetup = (): void => {
    error = "";
    mode = "setup";
    render();
  };

  /** Forgets the encrypted key; the editor is turned off (reload) when it was running. */
  const removeVault = (): void => {
    vault.remove();
    draftUrl = null;
    confirmingDelete = false;
    if (session.isActive()) {
      deps.turnOff();
      return;
    }
    mode = "setup";
    render();
  };

  // ---- rendering -----------------------------------------------------------------------------------------------------------
  /** Secrets must not stay in the DOM once used: every render rebuilds the forms from scratch, so the fields are emptied. */
  function render(): void {
    body.replaceChildren();

    if (mode === "active") {
      body.append(
        h(
          "div",
          { class: "tgp-stack" },
          h("p", {}, "The editor is ", h("strong", {}, "on"), ": hold ", h("kbd", {}, "Alt"), " (", h("kbd", {}, "⌥"), ") and click a text of the page to translate it."),
          h("p", { class: "tgp-muted" }, "Changes are saved in the Tolgee project, not in the application's source files: pull them back with your usual Tolgee CLI workflow."),
          h(
            "div",
            { class: "tgp-actions" },
            button("Turn off (reloads)", "secondary", () => deps.turnOff()),
            button("Change URL / key", "secondary", startSetup),
            button("Delete", "danger", () => {
              confirmingDelete = true;
              render();
            }),
          ),
        ),
      );
    } else if (mode === "unlock") {
      const url = h("input", { name: "username", type: "text", autocomplete: "username" });
      url.value = apiUrlValue();
      url.addEventListener("input", () => (draftUrl = url.value));
      const pass = h("input", { name: "password", type: "password", autocomplete: "current-password", required: true });
      const form = h(
        "form",
        { autocomplete: "on" },
        h("label", {}, "Tolgee URL", url),
        h("label", {}, "Passphrase", pass),
        h(
          "div",
          { class: "tgp-actions" },
          button("Unlock and turn on", "primary", undefined, "submit"),
          button("Change URL / key", "secondary", startSetup),
          button("Delete", "danger", () => {
            confirmingDelete = true;
            render();
          }),
        ),
      );
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        void unlock(pass.value);
      });
      body.append(form);
      queueMicrotask(() => pass.focus());
    } else {
      const url = h("input", { name: "username", type: "text", inputmode: "url", autocomplete: "username", required: true });
      url.value = apiUrlValue();
      url.addEventListener("input", () => (draftUrl = url.value));
      const key = h("input", {
        name: "tolgee-api-key",
        type: "password",
        autocomplete: "off",
        spellcheck: "false",
        autocapitalize: "none",
        "data-1p-ignore": true,
        "data-lpignore": "true",
        "data-bwignore": true,
        "data-form-type": "other",
        required: true,
      });
      const pass = h("input", {
        name: "password",
        type: "password",
        autocomplete: "new-password",
        minlength: String(MIN_PASSPHRASE_LENGTH),
        required: true,
      });
      const form = h(
        "form",
        { autocomplete: "on" },
        h("label", {}, "Tolgee URL", url),
        h("label", {}, "API key (project API key, or personal token)", key),
        h("label", {}, `Passphrase to encrypt it (${MIN_PASSPHRASE_LENGTH}+ characters)`, pass),
        h(
          "p",
          { class: "tgp-muted" },
          "Tip: let your password manager generate the passphrase and save it for this URL; next time it fills it for you. " +
            "Use a key limited to this project and to reading/editing translations.",
        ),
        h(
          "div",
          { class: "tgp-actions" },
          button("Encrypt, save and turn on", "primary", undefined, "submit"),
          vault.has() ? button("Cancel", "secondary", () => { mode = "unlock"; render(); }) : null,
        ),
      );
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        void save(url.value, key.value, pass.value);
      });
      body.append(form);
      queueMicrotask(() => pass.focus());
    }

    if (confirmingDelete) {
      body.append(
        h(
          "div",
          { class: "tgp-confirm" },
          "Delete the encrypted key from this browser? (The key stays valid in Tolgee.)",
          h(
            "div",
            { class: "tgp-actions" },
            button("Yes, delete", "danger", removeVault),
            button("No", "secondary", () => {
              confirmingDelete = false;
              render();
            }),
          ),
        ),
      );
    }

    if (error) body.append(h("p", { class: "tgp-error", role: "alert" }, error));
  }

  render();
  document.body.appendChild(root);
  return close;
}
