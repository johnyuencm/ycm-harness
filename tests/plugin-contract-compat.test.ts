import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";

const repoRoot = path.resolve(import.meta.dirname, "..");
const pluginRoot = path.join(repoRoot, "plugin");
const validator = path.join(
  homedir(),
  ".codex",
  "skills",
  ".system",
  "plugin-creator",
  "scripts",
  "validate_plugin.py",
);

function runValidator(python: string, root: string) {
  const result = spawnSync(python, [validator, root], { encoding: "utf8" });
  // A spawn error leaves status null: name the cause, not null !== 1 (#427).
  assert.equal(result.error, undefined, `${python} did not start: ${result.error?.message}`);
  return result;
}

test("the Codex plugin ships no hooks: sync writes them to ~/.codex/hooks.json", () => {
  const manifest = JSON.parse(readFileSync(path.join(pluginRoot, ".codex-plugin", "plugin.json"), "utf8"));
  assert.equal(manifest.hooks, undefined);
  // Codex loads hooks/hooks.json by default when the manifest names no hooks file.
  assert.equal(existsSync(path.join(pluginRoot, "hooks", "hooks.json")), false);
});

test(
  "the bundled validator accepts the plugin",
  { skip: !existsSync(validator) },
  (t) => {
  // python3 first: on POSIX `python` can be missing or a broken shim. A store stub starts, but its --version fails (#427).
  const failed: string[] = [];
  const python = ["python3", "python"].find((name) => {
    const probe = spawnSync(name, ["--version"]);
    if (probe.status !== 0) failed.push(`${name}: ${probe.error?.message ?? `exit ${probe.status ?? probe.signal}`}`);
    return probe.status === 0;
  });
  if (!python) return t.skip(`no python3 or python starts (${failed.join("; ")})`);
  const result = runValidator(python, pluginRoot);
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  },
);
