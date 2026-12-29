// The one backup rule for user files that the harness changes: the commander scripts call it, and
// so does the CLI config writer (src/cli/client-config.ts loads this file). One harness folder
// outside the user's own dirs, so a dotfiles repo that ignores a file by name never sees the copy;
// folder 0700, file 0600, a `.gitignore` of `*`, the newest five copies per file, and a backup
// never replaces another, and the same bytes as the newest copy make no new copy. A sudo run gives
// the new folders and the copy back to the file's owner.

import { constants, promises as fs } from "node:fs";
import path from "node:path";

const KEEP_BACKUPS = 5;

/** The last rule of a `.gitignore`: git uses the last rule that matches. */
const lastRule = (rules) => rules.split(/\r?\n/).map((line) => line.trimEnd()).filter((line) => line && !line.startsWith("#")).at(-1);

/**
 * Why no backup can go into `dir`, found with no write: the Error that backupFile would throw, or
 * undefined. backupFile runs it first, and doctor runs it too, so both give the same refusal. An
 * error with code ENOTPLAIN, ENOTFOLDER or ENOTOWNER has the next step as its message.
 * shortcut: a failure that only a write shows (a full disk) is not found here; sync reports it.
 */
export async function backupProblem(dir) {
  // The nearest folder of `dir` that exists must be a folder that this user can write.
  for (let at = path.resolve(dir); ; at = path.dirname(at)) {
    let stat;
    try {
      stat = await fs.stat(at);
    } catch (err) {
      // A missing folder, or a file in the path above it: look one folder up.
      if ((err?.code === "ENOENT" || err?.code === "ENOTDIR") && path.dirname(at) !== at) continue;
      return err;
    }
    if (!stat.isDirectory()) {
      return Object.assign(new Error(`${at} is not a folder; move it away, so that the backups can go into ${dir}`), { code: "ENOTFOLDER" });
    }
    // backupFile sets the backup folder to mode 0700, and only its owner (or root) can do that.
    const uid = process.getuid?.();
    if (at === path.resolve(dir) && uid !== undefined && uid !== 0 && stat.uid !== uid) {
      return Object.assign(new Error(`${dir} belongs to another user; make your user its owner, or move it away`), { code: "ENOTOWNER" });
    }
    try {
      await fs.access(at, constants.W_OK);
    } catch (err) {
      return err;
    }
    break;
  }
  // A link or a hard link can lead to a file outside this folder (for example a global gitignore).
  const ignore = path.join(dir, ".gitignore");
  const stat = await fs.lstat(ignore).catch((err) => (err?.code === "ENOENT" ? undefined : err));
  if (stat instanceof Error) return stat;
  if (stat && (!stat.isFile() || stat.nlink > 1)) {
    return Object.assign(new Error(`replace ${ignore} with a plain file (it is a link or not a plain file)`), { code: "ENOTPLAIN" });
  }
  if (!stat) return undefined;
  // backupFile reads the .gitignore, and adds `*` when `*` is not its last rule.
  try {
    if (lastRule(await fs.readFile(ignore, "utf8")) !== "*") await fs.access(ignore, constants.W_OK);
  } catch (err) {
    return err;
  }
  return undefined;
}

/** Copy `file` to `<dir>/<name>.<time>` and return the copy's path. */
export async function backupFile(file, dir) {
  const problem = await backupProblem(dir);
  if (problem) throw problem;
  const owner = await fs.stat(file);
  const created = await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  await fs.chmod(dir, 0o700);
  // A sudo run gives the new folders back to the file's owner.
  for (let d = dir; created && d.startsWith(created); d = path.dirname(d)) {
    await fs.chown(d, owner.uid, owner.gid).catch(() => undefined);
  }
  // Git uses the last rule that matches, so `*` as the last rule keeps every backup ignored, and
  // the user's own lines stay. backupProblem refused a .gitignore that is a link or a hard link.
  const ignore = path.join(dir, ".gitignore");
  const rules = await fs.readFile(ignore, "utf8").catch((err) => {
    if (err?.code === "ENOENT") return "";
    throw err;
  });
  if (lastRule(rules) !== "*") {
    await fs.appendFile(ignore, `${rules && !rules.endsWith("\n") ? "\n" : ""}*\n`, { mode: 0o600 });
    // A sudo run gives a new .gitignore back too: a root-owned one stops every later backup.
    await fs.chown(ignore, owner.uid, owner.gid).catch(() => undefined);
  }
  const name = path.basename(file);
  const mine = new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\.\\d{8}T\\d{9}Z(?:-\\d+)?$`);
  const copies = async () =>
    (await fs.readdir(dir)).filter((entry) => mine.test(entry)).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const data = await fs.readFile(file);
  // The newest copy already holds these bytes: a second copy would only push an older one out.
  const newest = (await copies()).at(-1);
  if (newest && (await fs.readFile(path.join(dir, newest)).catch(() => undefined))?.equals(data)) return path.join(dir, newest);
  const base = `${name}.${new Date().toISOString().replace(/[-:.]/g, "")}`;
  // Never reuse a name, also after a cleanup: count up from the last copy with this time.
  const used = (await copies()).filter((entry) => entry === base || entry.startsWith(`${base}-`));
  let backup = "";
  for (let n = used.length ? Number(used.at(-1).slice(base.length + 1) || 0) + 1 : 0; !backup; n += 1) {
    const candidate = path.join(dir, n ? `${base}-${n}` : base);
    try {
      await fs.writeFile(candidate, data, { mode: 0o600, flag: "wx" });
      backup = candidate;
    } catch (err) {
      if (err?.code !== "EEXIST") throw err;
    }
  }
  await fs.chown(backup, owner.uid, owner.gid).catch(() => undefined);
  for (const old of (await copies()).slice(0, -KEEP_BACKUPS)) await fs.rm(path.join(dir, old), { force: true });
  return backup;
}
