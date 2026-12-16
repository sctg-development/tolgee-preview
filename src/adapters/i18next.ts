/**
 * Adapter for **i18next**: covers react-i18next (React 19), i18next-vue, and any other binding built on i18next.
 *
 * How it works: i18next lets a "post-processor" rewrite every translated string. Once the editor is unlocked we register one
 * that hands each string to Tolgee (which appends invisible markers to it), then ask i18next to re-render.
 * Until the unlock NOTHING is registered, so a visitor's translations go through no Tolgee code.
 *
 * Usage (see README):
 *   if (__TOLGEE_PREVIEW__) import("@sctg/tolgee-preview/i18next").then((m) => m.setupTolgeePreview({ i18n }));
 */
import type { Module } from "i18next";
import { createTolgeePreview } from "../launcher.js";
import type { I18nAdapter, TolgeePreviewHandle, TolgeePreviewOptions, WrapInfo } from "../types.js";

/**
 * The few members of an i18next instance we use.
 * WHY not `import type { i18n } from "i18next"`: an application and this package may end up with two copies (or two major versions) of
 * i18next types, and their `i18n` types are then mutually incompatible even though the objects work. A structural type avoids that.
 */
export interface I18nextLike {
  language: string;
  options: { defaultNS?: unknown; postProcess?: unknown };
  on(event: "languageChanged", callback: (language: string) => void): unknown;
  use(module: Module): unknown;
  changeLanguage(language?: string): Promise<unknown>;
}

/**
 * Converts an i18next key path into the name Tolgee stores for array items.
 * Tolgee names the items of a JSON array `list[0]`, whereas i18next resolves them as `list.0` (texts read with `returnObjects`).
 * Without the conversion the dialog looks for a key that does not exist.
 *
 *   toTolgeeArrayKey("a.paragraphs.0")  === "a.paragraphs[0]"
 *   toTolgeeArrayKey("a.list.1.title")  === "a.list[1].title"
 *
 * Caveat: an object property that is itself numeric would be converted too; use the `transformKey` option if you have such keys.
 */
export function toTolgeeArrayKey(key: string): string {
  return key.replace(/\.(\d+)(?=\.|$)/g, "[$1]");
}

/** Options of the i18next entry. */
export interface I18nextPreviewOptions extends TolgeePreviewOptions {
  /** The application's i18next instance (the one passed to `initReactI18next`, or the default export of `i18next`). */
  i18n: I18nextLike;
  /**
   * Maps an i18next namespace to a Tolgee namespace.
   * By default the i18next DEFAULT namespace (`translation`) maps to "no namespace" and any other namespace is kept as is:
   * that matches a Tolgee project imported from flat JSON files (`fr-FR.json`...) without namespaces.
   * Provide your own function when your Tolgee project uses one namespace per i18next namespace, including the default one.
   */
  namespace?: (ns: string | undefined) => string | undefined;
  /**
   * Converts the i18next key into the Tolgee key name.
   * @default toTolgeeArrayKey (`list.0` becomes `list[0]`, the way Tolgee names JSON array items)
   */
  transformKey?: (key: string) => string;
}

/** Name under which the post-processor is registered in i18next. */
const PROCESSOR_NAME = "tolgeePreviewProcessor";

/**
 * Builds the adapter without starting anything. Exported for tests and for applications that drive the core by hand.
 */
export function i18nextAdapter(
  i18n: I18nextLike,
  namespace?: I18nextPreviewOptions["namespace"],
  transformKey: (key: string) => string = toTolgeeArrayKey,
): I18nAdapter {
  const mapNamespace =
    namespace ??
    ((ns: string | undefined) => {
      const defaultNs = i18n.options.defaultNS;
      const defaults: unknown[] = Array.isArray(defaultNs) ? defaultNs : [defaultNs];
      return ns !== undefined && defaults.includes(ns) ? undefined : ns;
    });

  return {
    getLanguage: () => i18n.language,

    onLanguageChange: (callback) => {
      i18n.on("languageChanged", (language: string) => {
        if (language) callback(language);
      });
    },

    install(wrap: (info: WrapInfo) => string) {
      const processor = {
        type: "postProcessor",
        name: PROCESSOR_NAME,
        process(value: unknown, keys: string | string[], options: Record<string, unknown>, translator: any) {
          // Objects/arrays (`returnObjects`) are processed leaf by leaf by i18next itself; only strings are wrapped here.
          if (typeof value !== "string" || value === "" || options.noWrap) return value;
          // `keys` is the list given to `t()`; i18next resolves the LAST one (the others are fallbacks).
          const rawKey = Array.isArray(keys) ? keys[keys.length - 1] : keys;
          if (typeof rawKey !== "string") return value;
          // The key may carry its namespace ("ns:key"): `extractFromKey` is i18next's own parser for that.
          const { key, namespaces } = translator.extractFromKey(rawKey, options) as { key: string; namespaces?: string[] | string };
          const ns = (Array.isArray(namespaces) ? namespaces[0] : namespaces) ?? (options.ns as string | undefined) ?? undefined;
          return wrap({ key: transformKey(key), ns: mapNamespace(ns), translation: value, defaultValue: options.defaultValue as string | undefined });
        },
      } as unknown as Module;
      i18n.use(processor);

      // Appended to the application's own post-processors (never replaced), once.
      const current = i18n.options.postProcess;
      const list: string[] = Array.isArray(current) ? current : typeof current === "string" && current ? [current] : [];
      if (!list.includes(PROCESSOR_NAME)) i18n.options.postProcess = [...list, PROCESSOR_NAME];
    },

    // Changing the language to the current one re-emits `languageChanged`, which every binding (react-i18next's
    // `useTranslation`, i18next-vue...) listens to in order to re-render with fresh `t` results.
    refresh: async () => {
      await i18n.changeLanguage(i18n.language);
    },
  };
}

/**
 * Starts the preview editor for an i18next application.
 * @returns a handle to open the modal from the application's own UI (optional)
 */
export function setupTolgeePreview({ i18n, namespace, transformKey, ...options }: I18nextPreviewOptions): TolgeePreviewHandle {
  return createTolgeePreview(i18nextAdapter(i18n, namespace, transformKey), options);
}
