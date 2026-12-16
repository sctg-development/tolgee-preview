/**
 * Stylesheet of the modal, injected once into the page.
 *
 * WHY plain CSS and not Tailwind/Vue/React: the package must work in any host application without asking for a build step,
 * a CSS framework or a component library. Every class is prefixed `tgp-` and scoped under `.tgp-root` so that it neither
 * leaks into the host page nor is broken by the host's resets.
 *
 * WHY no Shadow DOM: password managers (1Password, Apple Passwords, Bitwarden...) detect login forms in the regular DOM;
 * inside a shadow root several of them ignore the fields, and the whole point of the modal is that the manager can fill the passphrase.
 */

const STYLE_ID = "tgp-style";

const CSS = `
.tgp-root, .tgp-root * { box-sizing: border-box; }
.tgp-root {
  position: fixed; inset: 0; z-index: 2147483000;
  display: flex; align-items: center; justify-content: center; padding: 16px;
  background: rgb(0 0 0 / 0.7);
  font: 14px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color-scheme: light dark;
}
.tgp-root .tgp-card {
  position: relative; width: 100%; max-width: 448px; padding: 24px; border-radius: 12px;
  background: #fff; color: #1f2937; box-shadow: 0 25px 50px -12px rgb(0 0 0 / 0.5);
}
.tgp-root h2 { margin: 0 0 4px; font-size: 18px; font-weight: 600; color: inherit; }
.tgp-root p { margin: 0 0 12px; }
.tgp-root .tgp-muted { font-size: 12px; color: #6b7280; }
.tgp-root .tgp-close {
  position: absolute; top: 12px; right: 14px; border: 0; background: none; cursor: pointer;
  font-size: 18px; line-height: 1; color: #9ca3af;
}
.tgp-root .tgp-close:hover { color: #111827; }
.tgp-root form, .tgp-root .tgp-stack { display: grid; gap: 12px; margin: 0; }
.tgp-root label { display: block; font-size: 13px; }
.tgp-root input {
  display: block; width: 100%; margin-top: 4px; padding: 8px; font: inherit; font-size: 14px;
  border: 1px solid #d1d5db; border-radius: 8px; background: #f9fafb; color: #111827;
}
.tgp-root input:focus-visible, .tgp-root button:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
.tgp-root .tgp-actions { display: flex; flex-wrap: wrap; gap: 8px; padding-top: 4px; }
.tgp-root button.tgp-btn {
  padding: 8px 16px; font: inherit; font-size: 14px; font-weight: 500; cursor: pointer;
  border: 1px solid #d1d5db; border-radius: 8px; background: transparent; color: inherit;
}
.tgp-root button.tgp-btn:hover { background: #f3f4f6; }
.tgp-root button.tgp-primary { border-color: #1d4ed8; background: #1d4ed8; color: #fff; }
.tgp-root button.tgp-primary:hover { background: #1e40af; }
.tgp-root button.tgp-danger { border-color: #f87171; color: #b91c1c; }
.tgp-root button.tgp-danger:hover { background: #fef2f2; }
.tgp-root button:disabled { opacity: 0.5; cursor: default; }
.tgp-root .tgp-confirm {
  margin-top: 16px; padding: 12px; border: 1px solid #fca5a5; border-radius: 8px; background: #fef2f2; color: #991b1b;
}
.tgp-root .tgp-error { margin-top: 12px; color: #dc2626; }
.tgp-root kbd { padding: 0 4px; border: 1px solid #d1d5db; border-radius: 4px; font: inherit; font-size: 12px; }
.tgp-root code { font-size: 12px; }
@media (prefers-color-scheme: dark) {
  .tgp-root .tgp-card { background: #1f2937; color: #f3f4f6; }
  .tgp-root .tgp-muted { color: #9ca3af; }
  .tgp-root .tgp-close:hover { color: #fff; }
  .tgp-root input { border-color: #4b5563; background: #374151; color: #fff; }
  .tgp-root button.tgp-btn { border-color: #4b5563; }
  .tgp-root button.tgp-btn:hover { background: #374151; }
  .tgp-root button.tgp-danger { color: #fca5a5; }
  .tgp-root button.tgp-danger:hover { background: #450a0a; }
  .tgp-root .tgp-confirm { border-color: #b91c1c; background: #450a0a; color: #fecaca; }
  .tgp-root .tgp-error { color: #f87171; }
  .tgp-root kbd { border-color: #4b5563; }
}
`;

/** Adds the stylesheet to the page once (calling it again is a no-op). */
export function injectStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}
