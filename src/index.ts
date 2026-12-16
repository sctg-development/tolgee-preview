/**
 * Core entry of `@sctg/tolgee-preview`: framework-agnostic.
 *
 * Most applications should import a ready-made adapter instead (`@sctg/tolgee-preview/i18next` or
 * `.../vue-i18n`). Use this entry to write an adapter for another i18n library.
 */
export { createTolgeePreview } from "./launcher.js";
export { createVault, normalizeApiUrl, VaultError, MIN_PASSPHRASE_LENGTH } from "./vault.js";
export type { Vault } from "./vault.js";
export { OPEN_EVENT } from "./types.js";
export type { I18nAdapter, TolgeeCredentials, TolgeePreviewHandle, TolgeePreviewOptions, WrapInfo } from "./types.js";
