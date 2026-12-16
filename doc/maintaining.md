# Maintaining and publishing

## Commands

| Command | What it does |
|---|---|
| `npm ci` | install dev dependencies from `package-lock.json` |
| `npm run typecheck` | `tsc --noEmit` on sources and tests |
| `npm test` | vitest (happy-dom): vault, both adapters, launcher and modal. The vault tests take ~3 s (PBKDF2 is deliberately slow) |
| `npm run build` | compile `src/` to `dist/` with `tsc` |

## Trying the package in an application before publishing

```bash
cd tolgee-preview && npm ci && bun link && npm run build
cd ../my-app && bun add -d "@sctg/tolgee-preview@link:@sctg/tolgee-preview"
```

A linked package resolves its own imports from its real folder: the Vite plugin's `resolve.dedupe: ["@tolgee/web"]` makes the application's copy
of the SDK win. Rebuild (`npm run build`) after each change; the app picks up `dist/`.
Do **not** use `file:../tolgee-preview`: the package manager copies the whole folder, including `node_modules`, which duplicates i18next/vue types.

## Verify an integration

1. Production build: `grep -ril tolgee dist` prints nothing.
2. Preview build (`TOLGEE_PREVIEW=1`): open `/?tolgee`, set up with a Tolgee URL and key, then in the console
   `window.__tolgee.getVisibleKeys()` lists the keys on screen; Alt + click requests the key from the Tolgee API.

## Publishing

The package is published as **`@sctg/tolgee-preview`** from the public repository `sctg-development/tolgee-preview`, by GitHub Actions with npm
**trusted publishing (OIDC)** and **provenance**: no npm token exists anywhere, and each version carries a signed statement of the workflow and commit that built it.

- `.github/workflows/ci.yml`: typecheck, tests, build on every push to `main` and every pull request.
- `.github/workflows/publish.yml`: runs on a `v*` tag, checks that the tag equals the `package.json` version, then typechecks, tests, builds and runs `npm publish --provenance`.
  The manual trigger (Actions tab > Run workflow) defaults to a dry run.

### Releasing a version (normal case)

```bash
# bump "version" in package.json, commit, push to main, then:
git tag v0.1.1 && git push origin v0.1.1
```

### First publication (done once, by hand)

npm only lets you declare a trusted publisher on a package that **already exists**, and provenance can only be produced by a CI run, so `0.1.0` is published from a laptop
**without provenance**:

```bash
npm login                                  # account that owns the @sctg scope
npm run typecheck && npm test && npm run build
npm publish --access public --otp=<code>   # 6-digit code of your authenticator
```

Then on npmjs.com > package `@sctg/tolgee-preview` > Settings > **Trusted publisher** > GitHub Actions:

| Field | Value |
|---|---|
| Organization or user | `sctg-development` |
| Repository | `tolgee-preview` |
| Workflow filename | `publish.yml` |
| Environment | *(leave empty)* |

Optionally set "Publishing access" to *Require two-factor authentication and disallow tokens*. The next release (`v0.1.1`) is the first with provenance;
npm shows the "Built and signed on GitHub Actions" badge on the version page.

### Rules that keep it working

- **The workflow file name is part of the trust.** Renaming `publish.yml` or moving the repository breaks publishing until the npm entry is edited.
- `package.json` `repository.url` must be this repository, otherwise provenance is refused.
- npm 11.5.1+ is required for OIDC publishing; the workflow uses Node 24 and fails early otherwise.
- The tag must equal the `package.json` version; the workflow refuses a mismatch.
