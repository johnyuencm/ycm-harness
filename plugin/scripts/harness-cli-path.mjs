import { existsSync, lstatSync, realpathSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * The user's home folder, the one rule for every script: YCM_HARNESS_HOME (tests), then the home
 * variable of the platform (Windows: USERPROFILE, others: HOME), then the OS. An empty value counts
 * as unset. `userHome` in src/state/user-paths.ts has the same rule (tests/plugin-hook.test.ts).
 */
export function userHome() {
  const native = process.platform === "win32" ? process.env.USERPROFILE : process.env.HOME;
  return process.env.YCM_HARNESS_HOME || native || os.homedir() || os.userInfo().homedir;
}

/**
 * The first link at `dir` or in a folder above it, up to the home folder (left out), or undefined.
 * Such a link is the user's own, so a script never writes through it. Same rule as `linkOnPath`
 * in src/state/user-paths.ts.
 */
export function linkOnPath(dir, home = userHome()) {
  const root = path.resolve(home);
  const prefix = root.endsWith(path.sep) ? root : root + path.sep;
  // A home at the file system root ("/") is its own parent: stop at the top, else the walk never ends.
  for (let at = path.resolve(dir); at.startsWith(prefix) && at !== root; at = path.dirname(at)) {
    try {
      if (lstatSync(at).isSymbolicLink()) return at;
    } catch {
      // A missing folder is not a link.
    }
  }
  return undefined;
}

/**
 * CLI lookup for hooks that run from a SHA-pinned plugin tree (no sibling runtime).
 * Marketplace copies only ship plugin files; the full projection lives under
 * ~/.cursor/plugins/ycm-harness after `ycm-harness sync --cursor`.
 */
export function findHarnessCli(scriptDir) {
  const home = userHome();
  const candidates = [
    process.env.YCM_HARNESS_CLI,
    path.join(scriptDir, "..", "runtime", "dist", "cli", "index.js"),
    path.resolve(scriptDir, "..", "..", "dist", "cli", "index.js"),
  ];
  // Only borrow the Cursor projection when the caller is not the Codex tree. A
  // Codex hook must fail open (report "CLI is not available") rather than
  // silently run another client's runtime, whose env contracts differ. Cursor
  // and Claude both use the ~/.cursor projection: Claude cache installs ship no
  // runtime/ of their own.
  if (!isCodexTree(scriptDir)) {
    candidates.push(
      path.join(home, ".cursor", "plugins", "ycm-harness", "runtime", "dist", "cli", "index.js"),
      path.join(
        home,
        ".cursor",
        "plugins",
        "local",
        "ycm-harness",
        "runtime",
        "dist",
        "cli",
        "index.js",
      ),
    );
  }
  return candidates
    .filter((candidate) => typeof candidate === "string" && candidate.length > 0)
    .find((candidate) => existsSync(candidate));
}

function isCodexTree(scriptDir) {
  const pluginRoot = process.env.PLUGIN_ROOT;
  if (typeof pluginRoot === "string" && /(?:^|[\\/])\.codex[\\/]/i.test(pluginRoot)) return true;
  return /(?:^|[\\/])\.codex[\\/]/i.test(scriptDir);
}

/**
 * True when Node runs this module as its entry file. Node gives import.meta.url the real path, but argv[1]
 * keeps a symlink and the typed drive-letter case, so compare real paths. When `.native` throws (a Windows subst or RAM
 * drive), compare the JS real paths. A missing path is false.
 * Skill scripts that ship alone keep a copy of this rule (frontier.mjs, stress-walk.mjs, driver.mjs, chapters.mjs, review-commit-check.mjs).
 * Each copy holds the same "entry rule" block, byte for byte (tests/plugin-hook.test.ts): change this rule and every block together.
 */
export function isMainModule(metaUrl, argv1 = process.argv[1]) {
  // Node names the entry code of a stdin or eval run `file:///<cwd>/[evalN]` (`node - < file`, `node < file`, `node -e`).
  // Only the entry has that URL. An eval run with arguments puts the first one in argv[1]: use scriptArgs, not slice(2).
  if (/^file:.*\/\[eval\d*\]$/.test(metaUrl)) return true;
  if (typeof argv1 !== "string" || !argv1) return false;
  try {
    // `.native` asks the system for the canonical spelling (a Windows drive-letter case), as the skill copies do.
    return realpathSync.native(path.resolve(argv1)) === realpathSync.native(fileURLToPath(metaUrl));
  } catch {
    // `.native` can throw on a Windows subst or RAM drive, and this rule has no second signal (the skill copies read
    // import.meta.main): compare the JS real paths, which read such a drive (issue 353).
    try {
      return realpathSync(path.resolve(argv1)) === realpathSync(fileURLToPath(metaUrl));
    } catch {
      return false; // argv[1] names no file (an eval run's argument), or the module is no file (a data: URL).
    }
  }
}

/**
 * The arguments of an entry script. `node - args` keeps "-" in argv[1]; `node -e <text> args` puts the first argument
 * there, and that argument can be "-" too: an eval flag in execArgv tells the two apart.
 */
export function scriptArgs(metaUrl, argv = process.argv, execArgv = process.execArgv) {
  const evalRun = /^file:.*\/\[eval\d*\]$/.test(metaUrl);
  return argv.slice(evalRun && (argv[1] !== "-" || execArgv.some((a) => /^(?:-[a-zA-Z]*[ep]|--eval|--print)(?:=|$)/.test(a))) ? 1 : 2);
}
