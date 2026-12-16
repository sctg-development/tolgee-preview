# @sctg/tolgee-preview

**Alt + click Tolgee in-context editing on a deployed preview, without shipping any secret.**

One small package for **Vue 3 (vue-i18n)** and **React 19 (react-i18next)** — in fact any app built on **i18next** or **vue-i18n**.
Its design goals:

- **No secret in the bundle.** The maintainer types the Tolgee URL and API key in a modal. The key is stored **encrypted** in the browser
  (AES-256-GCM, key derived from a passphrase with PBKDF2, 600 000 rounds). The passphrase lives in the password manager and is never stored.
- **Zero cost in production.** A build-time switch removes the feature entirely: no code, no chunk.
- **Easy to integrate.** One Vite plugin line, three lines of application code, no component to add to your pages.
- **Framework independent UI.** The modal is plain DOM, identical in Vue and React; it is a real login form so password managers can fill it.

> It needs the Tolgee SDK `@tolgee/web` ≥ 7 (the TEA-ching fork `@sctg-teaching/tolgee-web` works and gives you the machine-translation block in the dialog).

## Install

```bash
bun add -d @sctg/tolgee-preview   # or npm i -D / pnpm add -D
bun add @tolgee/web            # or: @tolgee/web@npm:@sctg-teaching/tolgee-web@7.4.0-sctg.2 for the fork
```

`@tolgee/web` is a *peer* dependency: the app decides which copy (upstream or fork) is used. With the fork, also set an override so a
single copy exists (see the fork's `FORK.md`).

## Integrate (3 steps)

### 1. `vite.config.ts` — the build-time switch

```ts
import { tolgeePreview } from "@sctg/tolgee-preview/vite";

export default defineConfig({
  plugins: [/* … */ tolgeePreview()],
});
```

`tolgeePreview()` defines `__TOLGEE_PREVIEW__`: `true` on the dev server and when `TOLGEE_PREVIEW=1`, otherwise the literal **`false`**.
Pick another rule if you prefer: `tolgeePreview({ enabled: ({ mode }) => mode === "preview" })`.

### 2. TypeScript — declare the global

In `tsconfig.json`: `"types": ["vite/client", "@sctg/tolgee-preview/client"]`.

### 3. Application entry — two variants

**React 19 + react-i18next** (`src/main.tsx`) — or any app using **i18next**:

```ts
import i18n from "i18next"; // the instance you gave to initReactI18next

if (__TOLGEE_PREVIEW__) {
  void import("@sctg/tolgee-preview/i18next").then(({ setupTolgeePreview }) => setupTolgeePreview({ i18n }));
}
```

**Vue 3 + vue-i18n** (`src/main.ts`):

```ts
if (__TOLGEE_PREVIEW__) {
  void import("@sctg/tolgee-preview/vue-i18n").then(({ setupTolgeePreview }) => setupTolgeePreview({ i18n })); // i18n = createI18n(...)
}
```

Then build your **preview** with `TOLGEE_PREVIEW=1` (CI job or package script) and your **production** without it:

```jsonc
"build:preview": "TOLGEE_PREVIEW=1 vite build",
"build": "vite build"
```

Check that production is clean: `grep -ril tolgee dist` must print nothing.

## Use

1. Open the preview with **`?tolgee`** (removed from the address at once) or press **Alt + Shift + T**.
2. First time: Tolgee URL, API key (project-limited!), passphrase → *Encrypt, save and turn on*.
3. **Alt + click** a text → the Tolgee dialog opens for its key.
4. Next visits: only the passphrase. After a reload the unlock prompt comes back by itself while the editor is on.

Changes are saved **in the Tolgee project**; bring them back to your locale files with the Tolgee CLI.

## Options

All `setupTolgeePreview` calls accept these (plus `i18n`, and `namespace` for i18next):

| Option | Default | Meaning |
|---|---|---|
| `storagePrefix` | `"tolgee-preview"` | `localStorage` keys are `<prefix>-vault` and `<prefix>-on`. Use it to keep an existing vault, or to separate apps on one origin |
| `defaultApiUrl` | `"https://app.tolgee.io"` | URL proposed in the setup form (put your self-hosted Tolgee here) |
| `queryParam` | `"tolgee"` | address parameter that opens the modal (`?tolgee=0` turns the editor off); `false` disables |
| `shortcut` | `"Alt+Shift+T"` | keyboard shortcut, matched on the physical key; `false` disables |
| `autoPrompt` | `true` | show the unlock prompt again after a reload when the editor was on |
| `altClickThroughOverlays` | `true` | while Alt is held, turns off link overlays (`a::after { inset: 0 }` "stretched links") so Alt + click reaches the text under the pointer, not the card's title |
| `namespace` *(i18next)* | default ns → none | maps an i18next namespace to a Tolgee namespace |
| `transformKey` *(i18next)* | `list.0` → `list[0]` | converts the i18next key to the Tolgee key name (Tolgee names JSON array items `list[0]`) |

`setupTolgeePreview` returns `{ open, close, isActive, destroy }`: call `open()` from your own UI (a "Translate" link in an admin footer, for example).
Code that is **not** behind `__TOLGEE_PREVIEW__` (a Vue footer, say) should not import the package: dispatch the DOM event instead, it is the same as `open()`:

```ts
document.dispatchEvent(new CustomEvent("tolgee-preview:open"));
```

## Vue project already using the old in-repo addon (`mcfly-tolgee-vault`)

Pass `storagePrefix: "mcfly-tolgee"`: the new package reads the **same** storage keys and the same vault format, so existing
encrypted keys keep working and nobody has to re-enter anything.

## Good to know

- **Use a Tolgee key limited to this project and to translations.** The vault protects the key *at rest*; a script running in the page while the editor is unlocked could use it.
- The Tolgee server must list the preview's origin in its CORS settings.
- If your app sends a Content-Security-Policy, allow `connect-src` to the Tolgee URL (and to `cdn.jsdelivr.net` with the fork, which loads the dialog bundle from there).
- Previews on different origins (each Cloudflare preview URL is one) each need their own first-time setup: `localStorage` is per origin.
- Turning the editor off reloads the page (the SDK cannot detach cleanly from the DOM).

## Documentation

The design manual is in [`doc/`](doc/README.md): architecture, security model, how to write an adapter, how to maintain and publish.

## License

MIT
