// Type-only check (not run by vitest): an application typed like lesailesdumontblanc must be accepted by the vue-i18n entry.
import { createI18n } from "vue-i18n";
import { setupTolgeePreview } from "../src/adapters/vue-i18n.js";

type MessageSchema = { nav: { home: string } };
type AvailableLanguage = "fr-FR" | "en-GB";

const i18n = createI18n<[MessageSchema | string], AvailableLanguage>({
  locale: "fr-FR",
  legacy: false,
  fallbackLocale: "en-GB",
  messages: { "fr-FR": { nav: { home: "Accueil" } }, "en-GB": "" },
});

setupTolgeePreview({ i18n });
