/**
 * The Tolgee session: starts the in-context editor with the credentials the maintainer unlocked, and plugs it into the
 * host application's i18n library through an {@link I18nAdapter}.
 *
 * The Tolgee SDK (`@tolgee/web`, several hundred kB) is imported dynamically: a page that never unlocks the editor never
 * downloads it.
 */
import type { I18nAdapter, TolgeeCredentials } from "./types.js";

/** Controls the editor of one page. */
export interface Session {
  /** Is the editor running in this page? */
  isActive(): boolean;
  /**
   * Starts the editor and re-renders the texts already on screen.
   * @param credentials the unlocked URL and key; they are handed to the SDK and kept nowhere else
   * @throws whatever the SDK throws (network, CORS, bad key): the modal shows it as is
   */
  activate(credentials: TolgeeCredentials): Promise<void>;
}

/**
 * @param adapter bridge to the application's i18n library
 */
export function createSession(adapter: I18nAdapter): Session {
  let active = false;

  return {
    isActive: () => active,

    async activate(credentials) {
      if (active) return;
      // Since @tolgee/web 7 the observer and the editor live in the separate `tools` entry (InContextTools).
      const [{ Tolgee }, { InContextTools }] = await Promise.all([import("@tolgee/web"), import("@tolgee/web/tools")]);
      const tolgee = Tolgee()
        .use(InContextTools())
        .init({ language: adapter.getLanguage(), apiUrl: credentials.apiUrl, apiKey: credentials.apiKey });
      await tolgee.run();

      // Tolgee must follow the application's language, otherwise the editor would open on a stale language.
      adapter.onLanguageChange((language) => void tolgee.changeLanguage(language));

      // Installed NOW and not at startup: a visitor's page never calls any Tolgee code, not even a no-op.
      adapter.install(({ key, ns, translation, defaultValue }) => {
        if (translation === "") return translation;
        // `translation` is the visible text: without it the observer would return ONLY its invisible marker and the text would vanish.
        return tolgee.wrap({ key, ns, defaultValue: defaultValue ?? translation, translation }) ?? translation;
      });
      await adapter.refresh();
      active = true;
    },
  };
}
