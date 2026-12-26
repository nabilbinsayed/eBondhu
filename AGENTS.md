# Repository Guidelines

## Copy & Writing Rules

- **No em dashes (`—`).** Never use em dashes in English or Bangla UI copy, landing pages, comments, README, docs, or plans. Use commas, colons, semicolons, parentheses, or separate sentences instead.
- **Avoid AI-slop phrasing.** Do not lean on clichés like "a quiet ..." (e.g., "a quiet companion", "a quiet tracker"), "effortless", "seamless", "reimagined", or negative-reassurance checklists ("no account / no X"). Write warm, direct, grounded copy.
- **Bangladeshi Bangla (`bn-BD`).** Use natural Bangladeshi Standard Cholit in the `আপনি` register unless explicitly asked otherwise. Keep English and Bangla decoupled rather than mirroring clause-for-clause, and validate edited HTML/i18n files with `lint_bangla.py`.
- **Keep hyphenated Bangla suffixes together.** Wrap English+Bangla tokens like `eBondhu-র` or `CSE-এর` in `<span class="nowrap">...</span>` on web pages so they never split across lines at the hyphen.

## Verification

- Run `npm run lint` and `npm run build:web` after editing `site/` or `src/`.
- Run `npm test` after editing `src/lib/`.
