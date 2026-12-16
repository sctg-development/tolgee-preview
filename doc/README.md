# Design manual — @sctg/tolgee-preview

Read this before changing the package. User-facing integration steps are in the [root README](../README.md).

| Page | Read it when… |
|---|---|
| [Architecture](architecture.md) | you look for where something lives, or why it is split this way |
| [Security model](security.md) | you touch the vault, the modal's fields, or what is stored |
| [Writing an adapter](adapters.md) | you add support for another i18n library, or fix one of the two existing adapters |
| [Maintaining and publishing](maintaining.md) | you run the tests, release a version, or test the package in an app |

**Rule of the repository:** a change that affects architecture, public options, storage format or workflow is finished only when
the matching page says it (same commit).
