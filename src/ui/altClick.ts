/**
 * Lets an Alt + click reach the TEXTS of a page that uses "stretched links".
 *
 * WHY: cards often make their whole surface clickable with `a::after { position: absolute; inset: 0 }`. That invisible layer sits above
 * the card's texts, so an Alt + click on a paragraph hits the title link instead and Tolgee opens the TITLE's key. While Alt is held we
 * switch the pseudo-element overlays of links off (`pointer-events: none`), so the click lands on the text really under the pointer.
 * The page's own CSS is left untouched, and the rule only applies while the key is down.
 */

const CLASS = "tgp-alt";
let installed = false;

/** Installs the Alt listeners once (calling it again is a no-op). Only call it once the editor is on: a visitor's page never gets it. */
export function letAltClickReachTexts(): void {
  if (installed) return;
  installed = true;
  const style = document.createElement("style");
  style.textContent = `html.${CLASS} a::before, html.${CLASS} a::after { pointer-events: none !important; }`;
  document.head.append(style);
  const root = document.documentElement;
  window.addEventListener("keydown", (e) => e.key === "Alt" && root.classList.add(CLASS));
  window.addEventListener("keyup", (e) => e.key === "Alt" && root.classList.remove(CLASS));
  // `keyup` is never delivered when the window loses focus while Alt is down (Alt+Tab): reset, or the overlays would stay off.
  window.addEventListener("blur", () => root.classList.remove(CLASS));
}
