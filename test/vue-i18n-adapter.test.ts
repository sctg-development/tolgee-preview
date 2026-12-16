import { createApp, nextTick } from "vue";
import { createI18n } from "vue-i18n";
import { describe, expect, it } from "vitest";
import { vueI18nAdapter } from "../src/adapters/vue-i18n.js";

const fakeWrap = ({ key, translation }: { key: string; translation: string }) => `${translation}|${key}`;

const make = (legacy: boolean) => {
  const i18n = createI18n({ legacy, locale: "fr", messages: { fr: { nav: { home: "Accueil" } }, en: { nav: { home: "Home" } } } });
  createApp({}).use(i18n);
  return i18n;
};

describe.each([false, true])("vue-i18n adapter (legacy: %s)", (legacy) => {
  it("wraps every text after install + refresh, and not before", () => {
    const i18n = make(legacy);
    const adapter = vueI18nAdapter(i18n);
    const t = (k: string) => (i18n.global as any).t(k);
    expect(t("nav.home")).toBe("Accueil");
    adapter.install(fakeWrap);
    adapter.refresh();
    expect(t("nav.home")).toBe("Accueil|nav.home");
  });

  it("reports the language and its changes", async () => {
    const i18n = make(legacy);
    const adapter = vueI18nAdapter(i18n);
    const seen: string[] = [];
    adapter.onLanguageChange((l) => seen.push(l));
    expect(adapter.getLanguage()).toBe("fr");
    const g = i18n.global as any;
    if (typeof g.locale === "string") g.locale = "en";
    else g.locale.value = "en";
    await nextTick();
    expect(seen).toEqual(["en"]);
  });

  it("chains with an existing post-translation handler", () => {
    const i18n = make(legacy);
    const g = i18n.global as any;
    const upper = (v: string) => v.toUpperCase();
    if (g.setPostTranslationHandler) g.setPostTranslationHandler(upper);
    else g.postTranslation = upper;
    const adapter = vueI18nAdapter(i18n);
    adapter.install(fakeWrap);
    adapter.refresh();
    expect(g.t("nav.home")).toBe("ACCUEIL|nav.home");
  });
});
