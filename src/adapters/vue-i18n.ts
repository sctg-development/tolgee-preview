/**
 * Adapter for **vue-i18n** (v9+, Vue 3), in composition mode (`legacy: false`) or legacy mode.
 *
 * How it works: vue-i18n has a `postTranslation` hook that rewrites every translated string. Once the editor is unlocked we install a
 * handler that hands each string to Tolgee (which appends invisible markers to it), then force vue-i18n to re-translate.
 * Until the unlock nothing is installed, so a visitor's translations go through no Tolgee code.
 *
 * Usage (see README):
 *   if (__TOLGEE_PREVIEW__) import("@sctg/tolgee-preview/vue-i18n").then((m) => m.setupTolgeePreview({ i18n }));
 */
import { watch } from "vue";
import type { I18n } from "vue-i18n";
import { createTolgeePreview } from "../launcher.js";
import type { I18nAdapter, TolgeePreviewHandle, TolgeePreviewOptions, WrapInfo } from "../types.js";

/** Options of the vue-i18n entry. */
export interface VueI18nPreviewOptions extends TolgeePreviewOptions {
  /** The object returned by `createI18n()`. */
  i18n: I18n<any, any, any, string, boolean>;
}

type PostHandler = (value: unknown, key: string) => unknown;

/** The part of the global composer we use; typed loosely because composition and legacy mode expose slightly different shapes. */
interface GlobalI18n {
  locale: string | { value: string };
  /** Composition mode (Composer). */
  getPostTranslationHandler?: () => PostHandler | null;
  setPostTranslationHandler?: (handler: PostHandler | null) => void;
  /** Legacy mode (VueI18n instance) exposes the same hook as a plain property instead of get/set methods. */
  postTranslation?: PostHandler | null;
  getLocaleMessage: (locale: string) => Record<string, unknown>;
  setLocaleMessage: (locale: string, message: Record<string, unknown>) => void;
}

/**
 * Builds the adapter without starting anything. Exported for tests and for applications that drive the core by hand.
 */
export function vueI18nAdapter(i18n: VueI18nPreviewOptions["i18n"]): I18nAdapter {
  const g = i18n.global as unknown as GlobalI18n;
  // In composition mode `locale` is a ref, in legacy mode a plain string accessor: normalise.
  const readLocale = (): string => (typeof g.locale === "string" ? g.locale : g.locale.value);

  return {
    getLanguage: readLocale,

    // `watch` on a getter works for both modes and is stopped with the app's lifetime.
    onLanguageChange: (callback) => {
      watch(readLocale, callback);
    },

    install(wrap: (info: WrapInfo) => string) {
      // Chain with a handler the application may already have, instead of silently replacing it.
      const previous = (g.getPostTranslationHandler ? g.getPostTranslationHandler() : g.postTranslation) ?? null;
      const handler: PostHandler = (value, key) => {
        const next = previous ? previous(value, key) : value;
        if (typeof next !== "string" || next === "") return next;
        return wrap({ key, translation: next });
      };
      if (g.setPostTranslationHandler) g.setPostTranslationHandler(handler);
      else g.postTranslation = handler;
    },

    // A NEW top-level message object makes vue-i18n re-translate every text already displayed.
    refresh: () => {
      const locale = readLocale();
      g.setLocaleMessage(locale, { ...g.getLocaleMessage(locale) });
    },
  };
}

/**
 * Starts the preview editor for a vue-i18n application.
 * @returns a handle to open the modal from the application's own UI (optional)
 */
export function setupTolgeePreview({ i18n, ...options }: VueI18nPreviewOptions): TolgeePreviewHandle {
  return createTolgeePreview(vueI18nAdapter(i18n), options);
}
