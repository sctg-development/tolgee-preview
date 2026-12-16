# Architecture

## The problem

A deployed preview should let a maintainer Alt + click a text and edit it in Tolgee, but the preview is a public site: the Tolgee API key
must not be in the bundle, and production visitors must not pay for the feature.

## Layers

```
 application ──if (__TOLGEE_PREVIEW__) import(...)──►  adapter  ──►  core (launcher, modal, vault, session)  ──►  @tolgee/web (dynamic)
                                                       i18next        framework independent                       downloaded at unlock
                                                       vue-i18n
```

| File | Role |
|---|---|
| `src/vite.ts` | Vite plugin: defines `__TOLGEE_PREVIEW__` (build-time switch) and dedupes `@tolgee/web` |
| `src/launcher.ts` | decides **when** the modal opens (`?tolgee`, shortcut, handle, after a reload); wires vault + session + modal |
| `src/ui/altClick.ts` | while Alt is held, disables link overlays so Alt + click reaches texts; installed only once the editor is on |
| `src/ui/modal.ts`, `src/ui/styles.ts` | the three-state modal (setup, unlock, active), plain DOM + one injected stylesheet |
| `src/vault.ts` | encrypted storage of the API key (see [security](security.md)) |
| `src/session.ts` | starts `@tolgee/web` with `InContextTools`, installs the adapter hook, keeps the language in sync |
| `src/adapters/*.ts` | the only code that knows an i18n library (see [adapters](adapters.md)) |
| `src/types.ts` | `I18nAdapter` and the public option types |
| `client.d.ts` | ambient declaration of `__TOLGEE_PREVIEW__` for the application |

## Decisions

| Decision | Why |
|---|---|
| UI in plain DOM, not Vue/React components | one implementation for both frameworks; no build step or CSS framework required in the host |
| No Shadow DOM | password managers (1Password, Apple Passwords, Bitwarden) often ignore login forms inside a shadow root; filling the passphrase is the point of the modal |
| Adapters per **i18n library**, not per UI framework | i18next serves React, Vue (i18next-vue) and others; vue-i18n is Vue only |
| `@tolgee/web` is a **peer** dependency, imported dynamically | the app chooses upstream or the fork; a visitor/maintainer who never unlocks never downloads the SDK |
| Build-time flag `__TOLGEE_PREVIEW__` through a Vite define | a literal `false` lets the bundler drop both the branch and the dynamic-import chunk; a runtime check could not |
| The hook (post-processor / `postTranslation`) is installed **at unlock**, not at startup | until the unlock a preview visitor's translations go through no Tolgee code at all |
| `I18nextLike` structural type in the i18next adapter | an app and this package can end with two copies of i18next types, which are then mutually incompatible |
| Default i18next namespace maps to **no** Tolgee namespace | matches a project imported from flat JSON files; overridable with `namespace` |
| Open-modal **DOM event** (`tolgee-preview:open`) in addition to the handle | application code outside the `__TOLGEE_PREVIEW__` branch (a footer link) can open the modal without importing the package or holding a handle |
| Array keys converted to `list[0]` by default (i18next adapter) | Tolgee names JSON array items that way; otherwise Alt + click on a text read with `returnObjects` finds no key |
| Storage keys derived from `storagePrefix` | lets the Vue project keep its existing `mcfly-tolgee-vault` entry |
| TypeScript compiled with plain `tsc` to `dist/` (no bundler) | the package has no assets; unbundled ESM keeps the dynamic imports intact for the application's bundler |

## Known limits

- English-only modal.
- Turning off reloads the page.
- Not tested end to end against a real Tolgee server in this repository: the unit tests cover vault, adapters and launcher/modal; the
  integration into `website-v2` was exercised with a fake Tolgee server (keys detected, API called on Alt + click).
