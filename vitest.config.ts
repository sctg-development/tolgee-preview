import { defineConfig } from "vitest/config";

export default defineConfig({
  // happy-dom everywhere: the vault needs `localStorage`, the modal needs a DOM. Node's WebCrypto is used as is.
  test: { environment: "happy-dom", include: ["test/**/*.test.ts"] },
});
