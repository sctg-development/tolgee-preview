/**
 * Ambient types of the package. Add it to the application's tsconfig:
 *   "types": ["@sctg/tolgee-preview/client"]
 * or write `/// <reference types="@sctg/tolgee-preview/client" />` in a `.d.ts` file of the application.
 */

/** Replaced at build time by `true` or `false` (see the `./vite` entry). Wrap the dynamic import of the package in `if (__TOLGEE_PREVIEW__)`. */
declare const __TOLGEE_PREVIEW__: boolean;
