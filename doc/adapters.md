# Writing an adapter

An adapter implements `I18nAdapter` (`src/types.ts`) for one i18n library:

| Member | Contract |
|---|---|
| `getLanguage()` | current language, used to start Tolgee on the same one |
| `onLanguageChange(cb)` | call `cb(language)` on each change so Tolgee follows |
| `install(wrap)` | register the hook that passes **every** translated string through `wrap({ key, ns?, translation, defaultValue? })`. Called once, at unlock |
| `refresh()` | re-render what is on screen so already displayed texts get the markers |

Then expose `setupTolgeePreview(options)` that calls `createTolgeePreview(adapter, options)` and add the entry to `exports` in `package.json`.

## The two provided adapters

**i18next** (`src/adapters/i18next.ts`) — a `postProcessor` module registered with `i18n.use()` and appended to `i18n.options.postProcess`
(existing post-processors are kept, registration is idempotent). The key comes from the key list given to `t()` (last element, i18next's own rule),
parsed with `translator.extractFromKey` to split an `ns:key` prefix. Non-strings and `noWrap: true` are returned untouched. `refresh` calls
`changeLanguage(current)`, which re-emits `languageChanged`, the event react-i18next and i18next-vue re-render on.

**vue-i18n** (`src/adapters/vue-i18n.ts`) — `setPostTranslationHandler` (composition mode) or the `postTranslation` property (legacy mode); chains
with a handler already set by the application. `refresh` replaces the current locale's messages by a shallow copy: a new top-level object
makes vue-i18n re-translate every displayed text. The language is observed with `watch(() => locale)`, which works in both modes.

## Pitfalls

- The wrapped value must still contain the visible text: Tolgee's observer **removes** its invisible markers from the DOM after reading them
  (so a `textContent` check will not show them). Check with `window.__tolgee.getVisibleKeys()` instead.
- Return the original value for anything that is not a non-empty string.
- Do not import the i18n library at runtime in the adapter if a type import is enough: the library is the application's.

## Tests

`test/i18next-adapter.test.ts` and `test/vue-i18n-adapter.test.ts` use the real libraries with a fake `wrap` that prints key and namespace. Copy that pattern.
