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
npm test
```

Node.js **>= 20** is required.

### Run the tests

- `npm test` builds `dist/` first: its `pretest` script runs `npm run build`, which deletes `dist/` and compiles it again.
- Run only one `npm test` at a time in one checkout. A second run deletes `dist/` while the first run reads it. Use one worktree for each parallel run.
- To run one test file alone, run `npm run build` first. Then run the file. Use two commands, because Windows PowerShell 5.1 does not accept `&&`:
  ```bash
  npm run build
  node --test --import tsx/esm tests/doctor.test.ts
  ```
- Most test files import `src/` through `tsx`, so they run your current code. Some tests start the built CLI or read `dist/`. For these tests, a single-file run uses the `dist/` that is on disk. Build again after each change in `src/`, or these tests run old code.
- `tsconfig.json` sets `noEmitOnError`. A build with a type error leaves no `dist/`. A global `ycm-harness` from `npm link` then fails until a build passes.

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
