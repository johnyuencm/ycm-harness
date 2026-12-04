# Contributing

Thanks for helping improve ycm-harness.

## Issues and workflow

- Track work with **GitHub Issues** on [`johnyuencm/ycm-harness`](https://github.com/johnyuencm/ycm-harness).
- Prefer a Project board kanban for status when one is linked to the repo.
- Agents and maintainers use the lean CLI (`ycm-harness ticket` / `goal`) with the **GitHub** ticket backend (`gh` must be authenticated). Local tickets remain available for offline work.

## Development

```bash
git clone https://github.com/johnyuencm/ycm-harness.git
cd ycm-harness
npm ci
npm run build
npm test
```

Node.js **>= 20** is required.

### Run the tests

- `npm test` builds `dist/` first: its `pretest` script runs `npm run build`, which deletes `dist/` and compiles it again.
- Run only one `npm test` at a time in one checkout. A second run deletes `dist/` while the first run reads it. Use one worktree for each parallel run.
- To run one test file alone, run `npm run build` first. Example: `npm run build && node --test --import tsx/esm tests/doctor.test.ts`.

Tests that exist only in the public repo live under `tests/public-only/`.
The private→public promote never copies, updates, prunes, or deletes that
directory. `npm test` and `npm run smoke` run the folder when it exists.

## Pull requests

1. Open an issue (or claim an existing one) describing the change.
2. Keep PRs focused; include tests for behavior changes.
3. Run `npm run typecheck` and `npm test` before requesting review.

## Docs

- Index of every doc: [`docs/README.md`](docs/README.md)
- Lean 0.3 contract: [`docs/lean-0.3.md`](docs/lean-0.3.md)
- CLI reference: [`docs/reference.md`](docs/reference.md)
