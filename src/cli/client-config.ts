import { promises as fs, constants as fsConstants, existsSync } from "node:fs";
import type { Stats } from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { writeTextAtomic } from "../state/io.js";

/**
 * One client config file that sync merges into and doctor audits: OpenCode
 * `opencode.json`, Claude `settings.json` or Codex `config.toml`. The adapter says
 * what sync wants. This module owns the rest: read, parse, the boundary rule, links,
 * the folder, the write and the message. Doctor calls checkClientConfig and sync
 * calls syncClientConfig, so both give the same refusal and the same next step.
 */
export interface ClientConfig {
  /** Report prefix, for example "opencode config". */
  label: string;
  file: string;
  /** A harness folder outside every client config dir, for backups of this file. */
  backupDir: string;
  /** What sync wants for the current text ("" when the file is missing). Pure. */
  plan(text: string): ConfigPlan;
  /** The part of a text that belongs to the user. A write must keep it equal. Pure. */
  userView(text: string): unknown;
}

/** `handEdit` is the same change in words, for when the module cannot write it. */
export type ConfigPlan =
  | { kind: "up-to-date" }
  | { kind: "write"; text: string; handEdit: string }
  | { kind: "refuse"; reason: string; next: string };

export type ConfigCheck =
  | { kind: "refuse"; message: string }
  | { kind: "up-to-date"; current: string }
  | { kind: "write"; current: string; text: string; handEdit: string; target: string; old?: Stats };

function refusal(config: ClientConfig, reason: string, next: string): string {
  return `${config.label}: ${reason}; left unchanged (${config.file}). ${next.charAt(0).toUpperCase()}${next.slice(1)}`;
}

/** Everything sync checks before a write, with no write. Doctor reports a refusal as a hand edit. */
export async function checkClientConfig(config: ClientConfig): Promise<ConfigCheck> {
  const refuse = (reason: string, next: string): ConfigCheck => ({ kind: "refuse", message: refusal(config, reason, next) });
  let real: string | undefined;
  let old: Stats | undefined;
  let current = "";
  try {
    real = await fs.realpath(config.file);
    old = await fs.stat(real);
    current = await fs.readFile(real, "utf8");
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code !== "ENOENT") return refuse(`cannot read it (${code ?? "error"})`, "check the file and its permissions");
    // A rename would turn a dangling link into a file.
    if ((await fs.lstat(config.file).catch(() => undefined))?.isSymbolicLink()) {
      return refuse("is a dangling symlink", "point the link at a file that exists, or remove the link");
    }
    real = undefined;
    old = undefined;
  }
  const plan = config.plan(current);
  if (plan.kind === "refuse") return refuse(plan.reason, plan.next);
  // Sync backs up an existing config before any writer changes it (the harness write, or a client
  // CLI step), so a backup that cannot be made is a refusal here: doctor and sync give one line.
  const blocked = old ? await backupCheck(config) : undefined;
  if (blocked) return { kind: "refuse", message: backupRefusal(config, blocked, plan.kind === "write" ? plan.handEdit : undefined) };
  if (plan.kind === "up-to-date") return { kind: "up-to-date", current };
  // Boundary rule: only the part sync owns may differ from what the file held.
  if (!isDeepStrictEqual(config.userView(plan.text), config.userView(current))) {
    return refuse("would change user values", plan.handEdit);
  }
  // A rename gives the path a new inode, and the other hard link keeps the old text.
  if (old && old.nlink > 1) {
    return refuse("is a hard link, and a rewrite would split it", `replace it with a regular file, or ${plan.handEdit}`);
  }
  const target = real ?? config.file;
  // shortcut: only the folder access is checked here; a failure that only the write shows
  // (EBUSY on a bind-mounted file, a full disk) reaches sync and --repair, not plain doctor.
  const denied = await fs.access(path.dirname(target), fsConstants.W_OK).then(
    () => undefined,
    (err: NodeJS.ErrnoException) => (err.code === "ENOENT" ? undefined : (err.code ?? "error")),
  );
  if (denied) return refuse(`cannot write its folder (${denied})`, `fix the folder permissions, or ${plan.handEdit}`);
  return { kind: "write", current, text: plan.text, handEdit: plan.handEdit, target, old };
}

/**
 * The backup rule has one copy, `plugin/scripts/backup-file.mjs`: the commander scripts run it
 * with no build, and this module loads the same file when it makes a backup. The path resolves in
 * the npm package and in a checkout, which ship `plugin/` next to the CLI code, and in the CLI
 * copy inside an installed plugin (three folders below it, with the scripts at `<plugin>/scripts/`). If the
 * file is missing, the backup fails, no writer changes the config, and the line says to reinstall.
 */
const BACKUP_SCRIPT = ["../../plugin/scripts/backup-file.mjs", "../../../scripts/backup-file.mjs"]
  .map((rel) => new URL(rel, import.meta.url))
  .find((url) => existsSync(url))?.href ?? new URL("../../plugin/scripts/backup-file.mjs", import.meta.url).href;

type BackupScript = { backupFile(file: string, dir: string): Promise<string>; backupProblem(dir: string): Promise<unknown> };

async function backupFile(file: string, dir: string): Promise<string> {
  return ((await import(BACKUP_SCRIPT)) as BackupScript).backupFile(file, dir);
}

/** Why no backup of this config can be made, found with no write, or undefined. */
async function backupCheck(config: ClientConfig): Promise<unknown> {
  try {
    return await ((await import(BACKUP_SCRIPT)) as BackupScript).backupProblem(config.backupDir);
  } catch (err) {
    // ERR_MODULE_NOT_FOUND: this CLI copy has no backup script next to it.
    return err;
  }
}

/** The report line, and what happened to the file: left unchanged by a refusal, up to date, or written. */
export type ConfigSync = { kind: "refuse" | "up-to-date" | "write"; line: string };

/** The next step for each backup failure that a user can fix. Other codes get "fix the backup folder". */
const BACKUP_NEXT: Record<string, (config: ClientConfig, error: NodeJS.ErrnoException) => string> = {
  // The backup script made these three, and their message is the next step.
  ENOTPLAIN: (_config, error) => error.message,
  ENOTFOLDER: (_config, error) => error.message,
  ENOTOWNER: (_config, error) => error.message,
  // This CLI copy has no backup script next to it (see BACKUP_SCRIPT).
  ERR_MODULE_NOT_FOUND: () =>
    "the harness install is not complete (it has no plugin/scripts/backup-file.mjs next to the CLI); reinstall the package (npm i -g ycm-harness)",
  // The folder, or its .gitignore that the backup reads and can add `*` to.
  EACCES: (config, error) => `make ${error.path ?? config.backupDir} readable and writable for you`,
  EPERM: (config, error) => `make ${error.path ?? config.backupDir} readable and writable for you`,
  EROFS: (config, error) => `make ${error.path ?? config.backupDir} writable for you (it is on a read-only disk)`,
};

/** The refusal for a backup that failed or cannot be made, with the next step for its cause. */
function backupRefusal(config: ClientConfig, err: unknown, handEdit?: string): string {
  const error = err as NodeJS.ErrnoException;
  const cause = error.code ? BACKUP_NEXT[error.code]?.(config, error) : undefined;
  const next = [cause, handEdit].filter(Boolean).join(", or ") || `fix the backup folder ${config.backupDir}`;
  return refusal(config, `backup failed (${error.code ?? "error"})`, next);
}

/** checkClientConfig, then a backup and the atomic write to the real path. */
export async function syncClientConfig(config: ClientConfig): Promise<ConfigSync> {
  const check = await checkClientConfig(config);
  if (check.kind === "refuse") return { kind: "refuse", line: check.message };
  if (check.kind === "up-to-date") return { kind: "up-to-date", line: `${config.label}: already up to date (${config.file})` };
  const { old, target } = check;
  let backup: string | undefined;
  try {
    // An easy undo: a copy of the old file in the harness backup folder.
    if (old) backup = await backupFile(config.file, config.backupDir);
  } catch (err) {
    return { kind: "refuse", line: backupRefusal(config, err, check.handEdit) };
  }
  try {
    // The new file keeps the old mode, and a dotfiles symlink stays a symlink.
    await writeTextAtomic(target, check.text, old ? old.mode & 0o777 : undefined);
    // A sudo run must not leave a root-owned file that the user cannot write.
    if (old) await fs.chown(target, old.uid, old.gid).catch(() => undefined);
  } catch (err) {
    return { kind: "refuse", line: refusal(config, `write failed (${(err as NodeJS.ErrnoException).code ?? "error"})`, check.handEdit) };
  }
  return { kind: "write", line: `${config.label}: updated ${config.file}${backup ? ` (backup ${backup})` : ""}` };
}

/**
 * A client CLI (opencode, codex, claude) writes its own config too. Before it runs, the config's
 * current bytes get a backup (the one backup rule makes no second copy of the same bytes).
 * Returns the refusal line when the backup fails: then the CLI must not run.
 */
export async function backupBeforeClientCli(config: ClientConfig): Promise<string | undefined> {
  if (!(await fs.stat(config.file).catch(() => undefined))) return undefined;
  try {
    await backupFile(config.file, config.backupDir);
    return undefined;
  } catch (err) {
    return backupRefusal(config, err);
  }
}

/**
 * Where JSON.parse fails: the shortest prefix with a real error ends at it. An error at
 * the very end of a prefix only means the prefix cuts a token, so it does not count.
 */
function jsonErrorOffset(text: string): number {
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const prefix = text.slice(0, mid + 1);
    let real = false;
    try {
      JSON.parse(prefix);
    } catch (err) {
      const message = (err as Error).message;
      const at = /at position (\d+)/.exec(message);
      real = !/end of JSON input/.test(message) && !(at && Number(at[1]) >= prefix.length);
    }
    if (real) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/**
 * A config text as a JSON object. Empty is `{}`. With `jsonc` (OpenCode), comments and
 * trailing commas outside strings are allowed, and `comments` says a comment was there.
 * An error names the parse error and its line and column, with no text from the file
 * (it can hold secrets).
 */
export function parseJsonObject(
  text: string,
  jsonc = false,
): { value: Record<string, unknown>; comments: boolean } | { error: string; next: string } {
  // A UTF-8 byte order mark (Windows editors save one) is no JSON. A blank keeps each parse position in place.
  if (text.charCodeAt(0) === 0xfeff) text = ` ${text.slice(1)}`;
  let comments = false;
  const json = jsonc
    ? text.replace(
        // Group 1 keeps a string. Else: a // or /* */ comment, or a comma before } or ].
        /("(?:[^"\\]|\\.)*")|\/\/[^\n]*|\/\*[\s\S]*?\*\/|,(?=\s*(?:(?:\/\/[^\n]*|\/\*[\s\S]*?\*\/)\s*)*[}\]])/g,
        (match: string, str: string | undefined) => {
          if (str !== undefined) return str;
          if (match !== ",") comments = true;
          // Blanks of the same length keep each parse position equal to its place in the file.
          return match.replace(/[^\n]/g, " ");
        },
      )
    : text;
  let value: unknown;
  try {
    value = JSON.parse(json.trim() ? json : "{}");
  } catch (err) {
    const message = (err as Error).message.replace(/ in JSON at position \d+.*$/, "").replace(/, (?:\.\.\.)?".*$/s, "");
    const offset = jsonErrorOffset(json);
    const before = json.slice(0, offset);
    const where = `line ${before.split("\n").length}, column ${offset - before.lastIndexOf("\n")}`;
    return { error: `${message} at ${where}`, next: `fix the JSON at ${where}` };
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return { value: value as Record<string, unknown>, comments };
  }
  const kind = value === null ? "null" : Array.isArray(value) ? "a list" : `a ${typeof value}`;
  return { error: `the top level is ${kind}, not an object`, next: "make the file a JSON object, for example {}" };
}

/** The rules of one JSON config. Both functions are pure and get the parsed object. */
export interface JsonConfigRules {
  label: string;
  file: string;
  backupDir: string;
  /** OpenCode reads JSONC: comments are allowed, but sync never rewrites a file with comments. */
  jsonc?: boolean;
  /** The object sync wants and the same change as a hand edit, or why sync cannot make one. */
  plan(value: Record<string, unknown>): { want: Record<string, unknown>; handEdit: string } | { reason: string; next: string };
  /** Everything but the values sync owns. */
  userValues(value: Record<string, unknown>): unknown;
}

export function jsonConfig(rules: JsonConfigRules): ClientConfig {
  return {
    label: rules.label,
    file: rules.file,
    backupDir: rules.backupDir,
    plan(text) {
      const parsed = parseJsonObject(text, rules.jsonc);
      if ("error" in parsed) return { kind: "refuse", reason: `unreadable (${parsed.error})`, next: parsed.next };
      const plan = rules.plan(parsed.value);
      if ("reason" in plan) return { kind: "refuse", reason: plan.reason, next: plan.next };
      if (isDeepStrictEqual(plan.want, parsed.value)) return { kind: "up-to-date" };
      // A rewrite would drop the user's comments.
      if (parsed.comments) return { kind: "refuse", reason: "has comments", next: plan.handEdit };
      // Keep the file's own indent: a tab, or 4 or 2 spaces.
      const lead = /^([ \t]+)\S/m.exec(text)?.[1] ?? "";
      const indent = lead.startsWith("\t") ? "\t" : lead.length === 4 ? 4 : 2;
      return { kind: "write", text: `${JSON.stringify(plan.want, null, indent)}\n`, handEdit: plan.handEdit };
    },
    userView(text) {
      const parsed = parseJsonObject(text, rules.jsonc);
      return "error" in parsed ? parsed : rules.userValues(parsed.value);
    },
  };
}
