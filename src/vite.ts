/**
 * Vite plugin: turns the preview editor on or off at BUILD time.
 *
 * WHY a build-time switch: the editor must cost production visitors NOTHING. The plugin replaces the global `__TOLGEE_PREVIEW__` by
 * the literal `true` or `false`. In the application you write `if (__TOLGEE_PREVIEW__) import("...")`: when the literal is `false`, the
 * bundler deletes the branch AND never emits a chunk for the dynamic import, so no byte of this package reaches the production bundle.
 *
 * Default rule: on for the dev server, and for a build when the environment variable `TOLGEE_PREVIEW=1` is set
 * (set it in the CI job that builds the preview, never in the production job).
 */
import type { Plugin } from "vite";

/** Options of the plugin. */
export interface TolgeePreviewPluginOptions {
  /**
   * Force the switch. Pass a function to decide from Vite's `command` (`serve` | `build`) and `mode`.
   * @default on for `serve`, and for `build` only when `process.env.TOLGEE_PREVIEW === "1"`
   */
  enabled?: boolean | ((context: { command: "serve" | "build"; mode: string }) => boolean);
}

/**
 * @example
 * // vite.config.ts
 * import { tolgeePreview } from "@sctg/tolgee-preview/vite";
 * export default defineConfig({ plugins: [tolgeePreview()] });
 */
export function tolgeePreview(options: TolgeePreviewPluginOptions = {}): Plugin {
  return {
    name: "tolgee-preview",
    config(_config, { command, mode }) {
      const rule = options.enabled ?? (({ command }) => command === "serve" || process.env.TOLGEE_PREVIEW === "1");
      const enabled = typeof rule === "function" ? rule({ command, mode }) : rule;
      return {
        define: { __TOLGEE_PREVIEW__: JSON.stringify(enabled) },
        // The package imports `@tolgee/web` itself. When it is linked from a folder (not installed from npm), Vite would resolve that
        // import next to the package and load a SECOND copy of the SDK, possibly the upstream one instead of the fork the application
        // pins. `dedupe` forces the application's own copy.
        resolve: { dedupe: ["@tolgee/web"] },
      };
    },
  };
}
