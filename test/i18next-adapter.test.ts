import i18next from "i18next";
import { describe, expect, it } from "vitest";
import { i18nextAdapter, toTolgeeArrayKey } from "../src/adapters/i18next.js";

/** A stand-in for Tolgee's wrap: makes the key and namespace visible so the tests can assert on them. */
const fakeWrap = ({ key, ns, translation }: { key: string; ns?: string; translation: string }) => `${translation}|${key}|${ns ?? "-"}`;

async function makeI18n() {
  const i18n = i18next.createInstance();
  await i18n.init({
    lng: "fr",
    fallbackLng: "fr",
    resources: {
      fr: { translation: { nav: { home: "Accueil" }, hello: "Bonjour {{name}}", list: ["a", "b"] }, extra: { title: "Titre" } },
    },
    postProcess: ["existing"],
  });
  return i18n;
}

describe("i18next adapter", () => {
  it("does nothing until installed", async () => {
    const i18n = await makeI18n();
    i18nextAdapter(i18n);
    expect(i18n.t("nav.home")).toBe("Accueil");
  });

  it("wraps strings with their key; the default namespace maps to none", async () => {
    const i18n = await makeI18n();
    i18nextAdapter(i18n).install(fakeWrap);
    expect(i18n.t("nav.home")).toBe("Accueil|nav.home|-");
    expect(i18n.t("hello", { name: "Ronan" })).toBe("Bonjour Ronan|hello|-");
  });

  it("keeps other namespaces, with the `ns:key` syntax or the option", async () => {
    const i18n = await makeI18n();
    i18nextAdapter(i18n).install(fakeWrap);
    expect(i18n.t("extra:title")).toBe("Titre|title|extra");
    expect(i18n.t("title", { ns: "extra" })).toBe("Titre|title|extra");
  });

  it("honours a custom namespace mapping, `noWrap`, and leaves non-strings alone", async () => {
    const i18n = await makeI18n();
    i18nextAdapter(i18n, (ns) => `ns-${ns}`).install(fakeWrap);
    expect(i18n.t("nav.home")).toBe("Accueil|nav.home|ns-translation");
    expect(i18n.t("nav.home", { noWrap: true } as never)).toBe("Accueil");
    expect(i18n.t("list", { returnObjects: true })).toEqual(["a|list[0]|ns-translation", "b|list[1]|ns-translation"]);
  });

  it("converts array item keys to the Tolgee naming, unless told otherwise", async () => {
    expect(toTolgeeArrayKey("a.paragraphs.0")).toBe("a.paragraphs[0]");
    expect(toTolgeeArrayKey("a.list.1.title")).toBe("a.list[1].title");
    expect(toTolgeeArrayKey("nav.home")).toBe("nav.home");
    const i18n = await makeI18n();
    i18nextAdapter(i18n, undefined, (key) => key).install(fakeWrap);
    expect(i18n.t("list", { returnObjects: true })).toEqual(["a|list.0|-", "b|list.1|-"]);
  });

  it("is idempotent and keeps the application's own post-processors", async () => {
    const i18n = await makeI18n();
    const adapter = i18nextAdapter(i18n);
    adapter.install(fakeWrap);
    adapter.install(fakeWrap);
    expect(i18n.options.postProcess).toEqual(["existing", "tolgeePreviewProcessor"]);
  });

  it("refresh emits languageChanged so that UI bindings re-render", async () => {
    const i18n = await makeI18n();
    const adapter = i18nextAdapter(i18n);
    let events = 0;
    adapter.onLanguageChange(() => events++);
    await adapter.refresh();
    expect(events).toBe(1);
  });
});
