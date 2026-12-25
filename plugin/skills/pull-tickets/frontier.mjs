#!/usr/bin/env node
/**
 * pull-tickets PR frontier filter.
 *
 * 1. A "record PR" is a PR whose changed files ALL match `recordGlobs` in
 *    record-globs.json. Our own PR is also a record PR when they are ALL run
 *    records: a `recordedTailGlobs` path with a `recordedTailTypes` file type.
 *    A script there is work. The test is the file list, never the branch name.
 * 2. Record PRs are never selected for review. They stay listed (`records`)
 *    for merge ordering.
 * 3. A PR whose head SHA already has a record is skipped (`recorded`).
 * 4. Recorded tail: our own work PR is also skipped when a record names one
 *    of its commits S and every path from S to the head is a run record.
 *    Review records in its branch (files that match `reviewRecordGlobs`)
 *    count too. A foreign PR is skipped only by a record of its exact head
 *    (rule 3).
 *    A body ref OWNER/REPO#N to our own open PR in another repo adds the
 *    review records in that PR's branch.
 * 5. A failed `gh pr list` (GraphQL) falls back to the REST PR list. If that
 *    fails too, the run stops: the last stderr line is `frontier: <reason>`,
 *    exit 1. Any other gh failure means "review", and prints a `warning:` line
 *    on stderr when it keeps a PR eligible, at most one per PR and cause. An
 *    expected miss (a 404 record, a body ref to an issue) stays quiet. The
 *    exit stays 0.
 *
 * Usage:
 *   node frontier.mjs --repo OWNER/REPO [--records-dir DIR] [--no-remote-records] [--json]
 *
 * --records-dir  the root of a checkout whose review records are read for
 *                reviewed head SHAs (merged records). Repeatable. A review
 *                record is a *.md file that matches `reviewRecordGlobs`, the
 *                same rule as for remote records. The globs match the path
 *                relative to this folder, so a subfolder matches nothing.
 *                A folder with no review record gives a `warning:` line.
 *                Run records in docs/agent-wiki/ do not count. Local
 *                worktrees in .claude/ and .worktrees/ are not read.
 * The review records (`reviewRecordGlobs`) of our own open record PRs and of
 * our own PR branches are also read (via `gh api`), unless
 * --no-remote-records is given. "Our own" means that the gh user
 * (`gh api user`) is the PR author.
 *
 * A record names its reviewed head SHA in front matter:
 *   ---
 *   reviewed_head_sha: 62cf9344d1c3...        (7-40 hex)
 *   ---
 * Several SHAs: `reviewed_head_shas: [aaaaaaa, bbbbbbb]`.
 * Legacy records without front matter are read from a heading that holds
 * `(head <sha>)`.
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { realpathSync as entryRealpath } from "node:fs";
import { fileURLToPath as entryFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
// entry rule: keep this block the same in every skill copy (tests/plugin-hook.test.ts compares them, issue 313).
// plugin/scripts/harness-cli-path.mjs holds the same rule as isMainModule and scriptArgs; a skill folder can ship alone.
// Node names the entry code of a stdin or eval run `file:///<cwd>/[evalN]`: test that name, not a realpath failure
// (a data: URL import also fails realpath). A file run compares real paths: argv[1] keeps a symlink or the drive-letter
// case. import.meta.main is a last signal only (Node 20 does not set it). `node - args` keeps "-" in argv[1];
// `node -e <text> args` puts the first argument there, also a "-": an eval flag in execArgv tells the two apart.
const evalRun = /^file:.*\/\[eval\d*\]$/.test(import.meta.url);
const isDirectRun = (() => {
  if (evalRun) return true;
  try {
    if (entryRealpath.native(process.argv[1]) === entryRealpath.native(entryFileURL(import.meta.url))) return true;
  } catch {
    // `.native` can throw on a Windows subst or RAM drive: compare the JS real paths, as isMainModule does (issue 468).
    try {
      if (entryRealpath(process.argv[1]) === entryRealpath(entryFileURL(import.meta.url))) return true;
    } catch {
      return import.meta.main === true; // argv[1] names no file, or there is no argv[1].
    }
  }
  return import.meta.main === true;
})();
const entryArgs = process.argv.slice(evalRun && (process.argv[1] !== "-" || process.execArgv.some((a) => /^(?:-[a-zA-Z]*[ep]|--eval|--print)(?:=|$)/.test(a))) ? 1 : 2);
// entry rule end

// CLI: any failure (also a bad record-globs.json at load) is one stderr line
// and exit 1, never a stack. The skill then fails closed.
if (isDirectRun) {
  process.on("uncaughtException", (e) => {
    // A stdin or eval run reads record-globs.json from the cwd: name the fix.
    // A file run reads it next to frontier.mjs: name the missing file (issue 337 UA4).
    const missing = e?.code === "ENOENT" && /record-globs\.json$/.test(e?.path ?? "");
    let hint = "";
    if (missing) hint = evalRun ? ". Run frontier.mjs by its path, or from the pull-tickets skill folder." : ". Restore record-globs.json next to frontier.mjs.";
    console.error(`frontier: ${String(e?.message ?? e).replace(/\s+/g, " ").trim()}${hint}`);
    process.exit(1);
  });
}

export function loadRecordGlobs(file = path.join(here, "record-globs.json"), key = "recordGlobs") {
  const parsed = JSON.parse(readFileSync(file, "utf8"));
  const globs = parsed[key];
  if (!Array.isArray(globs) || globs.length === 0 || globs.some((g) => typeof g !== "string" || !g)) {
    throw new Error(`${file}: ${key} must be a non-empty array of strings`);
  }
  return globs;
}

export const RECORD_GLOBS = loadRecordGlobs();
export const RECORDED_TAIL_GLOBS = loadRecordGlobs(undefined, "recordedTailGlobs");
export const RECORDED_TAIL_TYPES = loadRecordGlobs(undefined, "recordedTailTypes");
export const REVIEW_RECORD_GLOBS = loadRecordGlobs(undefined, "reviewRecordGlobs");

/**
 * GitHub path-filter semantics: `*` = any run of non-`/` chars, `**` = any
 * chars including `/`, `**` + `/` = zero or more directories.
 */
export function globToRegExp(glob) {
  let re = "";
  for (let i = 0; i < glob.length; ) {
    const c = glob[i];
    if (c === "*") {
      if (glob[i + 1] === "*") {
        if (glob[i + 2] === "/") {
          re += "(?:.*/)?";
          i += 3;
        } else {
          re += ".*";
          i += 2;
        }
      } else {
        re += "[^/]*";
        i += 1;
      }
    } else if (c === "?") {
      re += "[^/]";
      i += 1;
    } else {
      re += c.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
      i += 1;
    }
  }
  return new RegExp(`^${re}$`);
}

export function isRecordPath(file, globs = RECORD_GLOBS) {
  return globs.some((g) => globToRegExp(g).test(file));
}

/** A run record: a `tailGlobs` path with a record file type. A script there is work. */
const isRunRecord = (file, tailGlobs) => isRecordPath(file, tailGlobs) && RECORDED_TAIL_TYPES.includes(path.extname(file));

/**
 * `files`: changed paths of the PR. `changedFiles`: GitHub's total count, when
 * known. `gh pr list --json files` caps at 100 paths, so a short list means we
 * cannot prove the PR is all-record: treat it as a work PR (fail closed to
 * "reviewable"). `tailGlobs` (our own PR only): all run records is a record PR too.
 */
export function isRecordPr(files, { globs = RECORD_GLOBS, tailGlobs = [], changedFiles } = {}) {
  if (!Array.isArray(files) || files.length === 0) return false;
  if (typeof changedFiles === "number" && files.length < changedFiles) return false;
  return files.every((f) => isRecordPath(f, globs)) || files.every((f) => isRunRecord(f, tailGlobs));
}

/** Changed paths of a PR. `gh` gives { path } objects; a test can give strings. */
const prPaths = (pr) => (pr.files ?? []).map((f) => (typeof f === "string" ? f : f.path));

/** The record-PR flag that withRenameSources set one time, else the decision for a bare PR. */
const recordFlag = (pr, lists) => pr.isRecord ?? isRecordPr(prPaths(pr), { ...lists, changedFiles: pr.changedFiles });

const HEX_SHA = /\b[0-9a-f]{7,40}\b/gi;

/** Reviewed head SHAs named by one record file (lowercase). */
export function parseReviewedHeads(markdown) {
  const text = markdown.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const shas = new Set();
  const fm = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(text);
  if (fm) {
    for (const line of fm[1].split("\n")) {
      const m = /^reviewed_head_shas?\s*:\s*(.*)$/.exec(line.trim());
      if (m) for (const s of m[1].match(HEX_SHA) ?? []) shas.add(s.toLowerCase());
    }
    if (shas.size) return [...shas];
  }
  // Legacy: "# Phase-1 review — PR #317 (head 62cf934)".
  const body = fm ? text.slice(fm[0].length) : text;
  for (const line of body.split("\n").slice(0, 10)) {
    if (!/^#/.test(line)) continue;
    for (const m of line.matchAll(/\bhead\s+([0-9a-f]{7,40})\b/gi)) shas.add(m[1].toLowerCase());
  }
  return [...shas];
}

export function collectRecordedHeads(markdownTexts) {
  const out = new Set();
  for (const t of markdownTexts) for (const s of parseReviewedHeads(t)) out.add(s);
  return out;
}

/** The record SHA that covers `sha`, or undefined. `heads`: a Set of SHAs, or a Map keyed by SHA. */
function coveringRecord(sha, heads) {
  const s = String(sha ?? "").toLowerCase();
  for (const r of heads instanceof Map ? heads.keys() : heads) if (r.length >= 7 && s.startsWith(r)) return r;
}

/** A record SHA (7-40 hex) covers a head SHA when it is a prefix of it. */
export function isRecorded(headSha, recordedHeads) {
  return coveringRecord(headSha, recordedHeads) !== undefined;
}

/**
 * prs: [{ number, headRefOid, files: [{path}|string], changedFiles? , ...}]
 * Returns { selected, records, recorded }:
 *   selected  PRs eligible for review (work PRs, tip not yet recorded)
 *   records   record PRs: listed for merge ordering, never reviewed
 *   recorded  work PRs skipped, each with `reason` and `recordedSha`:
 *             "head"  a record names the head
 *             "tail"  a record names an earlier commit, only record files since
 *             `recordedIn` (OWNER/REPO#N) is set when the record is in a linked PR.
 * `recordHit(pr)` is a second check for a work PR whose head has no merged
 * record. It returns { reason, recordedSha, recordedIn? } or null.
 */
export function selectReviewTargets(prs, { recordedHeads = new Set(), globs = RECORD_GLOBS, recordHit = () => null } = {}) {
  const selected = [];
  const records = [];
  const recorded = [];
  for (const pr of prs) {
    if (recordFlag(pr, { globs })) {
      records.push(pr);
      continue;
    }
    const hit = isRecorded(pr.headRefOid, recordedHeads) ? { reason: "head", recordedSha: pr.headRefOid } : recordHit(pr);
    if (hit) recorded.push({ ...pr, ...hit });
    else selected.push(pr);
  }
  return { selected, records, recorded };
}

/** A file that can name reviewed SHAs: a *.md that matches `reviewGlobs`. Local and remote records use this one rule. */
export const isReviewRecord = (file, reviewGlobs = REVIEW_RECORD_GLOBS) => file.endsWith(".md") && isRecordPath(file, reviewGlobs);

// .claude and .worktrees hold local worktrees: their branch files are not merged records.
const SKIP_DIRS = new Set([".git", "node_modules", ".claude", ".worktrees"]);

/** The review records under `dir`, a checkout: each path relative to `dir` (with "/") must pass isReviewRecord. */
function walkReviewRecords(dir, reviewGlobs, rel = "", out = []) {
  for (const ent of readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    if (SKIP_DIRS.has(ent.name)) continue;
    const p = rel ? `${rel}/${ent.name}` : ent.name;
    // Dirent does not follow links: a dangling or looping symlink in the
    // checkout must not abort the whole frontier.
    if (ent.isDirectory()) walkReviewRecords(dir, reviewGlobs, p, out);
    else if (ent.isFile() && isReviewRecord(p, reviewGlobs)) out.push(path.join(dir, p));
  }
  return out;
}

// stdio "pipe": the gh text goes into the error (`err.stderr`), not to the
// terminal. A caught failure becomes one warning line, unless it is an
// expected miss. An uncaught one still shows the gh text in its message.
const defaultGh = (args) => execFileSync("gh", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: "pipe" });

/** First line of a gh error: its stderr when it has one, else its message. */
const short = (err) => String(err?.stderr || err?.message || err).trim().split("\n")[0];

// Expected miss: a record that is not at the head (deleted, or the old name of
// a rename). It stays quiet.
const expectedMiss = (err) => /HTTP 404/.test(short(err));

/**
 * Fetch open PRs with changed-file lists. `gh` is injectable for tests.
 * `gh pr list` needs GraphQL. The Claude cloud proxy blocks GraphQL with a 403
 * ("GitHub GraphQL is not available from Claude Code sessions"), so on any
 * `gh pr list` failure use the REST endpoints. If REST also fails, throw: the
 * run stops (fail closed).
 */
export function listOpenPrs(repo, gh = defaultGh) {
  const fields = "number,title,headRefName,headRefOid,isDraft,labels,changedFiles,files,createdAt,author,body";
  try {
    return JSON.parse(gh(["pr", "list", "-R", repo, "--state", "open", "--limit", "200", "--json", fields]));
  } catch (graphqlErr) {
    // stdio "pipe" keeps gh's own text off the terminal, so name the cause here.
    // The cloud proxy's 403 goes on with REST tips after "; ": keep the cause only.
    console.error(`frontier: gh pr list failed (${short(graphqlErr).split("; ")[0]}); listing PRs through REST`);
    try {
      return listOpenPrsRest(repo, gh);
    } catch (restErr) {
      // gh's own text ("... Use add_repo ...") first, not the long command line.
      throw new Error(`REST fallback failed: ${(restErr.stderr || restErr.message).trim()}`, { cause: graphqlErr });
    }
  }
}

/**
 * REST form of listOpenPrs, with the same fields (`author.login` is the REST
 * `user.login`). The REST list has no files, so read each PR's
 * files endpoint. That list already holds rename sources. A PR whose files
 * cannot be read gets an empty list: it is reviewed, never a record PR.
 * shortcut: the REST files endpoint stops at 3000 files and gives no count, so
 * a >3000-file PR whose first 3000 paths are records looks like a record PR,
 * upgrade to a pulls/N `changed_files` check if PRs that large occur.
 */
export function listOpenPrsRest(repo, gh = defaultGh) {
  const jq =
    ".[] | {number, title, headRefName: .head.ref, headRefOid: .head.sha, isDraft: .draft, labels: [.labels[] | {name}], createdAt: .created_at, author: {login: .user.login}, body}";
  const out = gh(["api", "--paginate", `repos/${repo}/pulls?state=open&per_page=100`, "--jq", jq]);
  return out
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const pr = JSON.parse(line);
      let files = [];
      let filesError;
      try {
        files = changedPathsWithRenames(repo, pr.number, gh).map((p) => ({ path: p }));
      } catch (err) {
        // Not provably a record PR: keep it reviewable. withRenameSources warns.
        filesError = short(err);
      }
      return { ...pr, files, renamesRead: true, filesError };
    });
}

/**
 * Changed paths of one PR including the OLD name of every renamed file.
 * `gh pr list --json files` (GraphQL) lists only the new path of a rename, so
 * a move of `src/x.ts` into a record path would look like a record PR. The
 * REST files endpoint carries `previous_filename`. Throws on any gh failure.
 */
export function changedPathsWithRenames(repo, number, gh = defaultGh) {
  const jq = ".[] | (.filename, (.previous_filename // empty))";
  const out = gh(["api", "--paginate", `repos/${repo}/pulls/${number}/files?per_page=100`, "--jq", jq]);
  return out.split("\n").filter(Boolean);
}

/**
 * Decide "record PR" one time per PR and set `isRecord`. A PR that looks like
 * a record PR by new paths gets a second look at the old paths, unless the
 * REST list already read them (`renamesRead`). If they cannot be read, the PR
 * is not provably a record: fail closed to "reviewable" (empty file list).
 */
export function withRenameSources(repo, pr, { globs = RECORD_GLOBS, tailGlobs = [], gh = defaultGh, warn = () => {} } = {}) {
  const isRecord = recordFlag(pr, { globs, tailGlobs });
  if (pr.filesError) warn(`rename read failed (${pr.filesError})`);
  if (pr.renamesRead || !isRecord) return { ...pr, isRecord };
  try {
    const paths = changedPathsWithRenames(repo, pr.number, gh);
    return { ...pr, files: paths.map((p) => ({ path: p })), isRecord: isRecordPr(paths, { globs, tailGlobs, changedFiles: pr.changedFiles }) };
  } catch (err) {
    warn(`rename read failed (${short(err)})`);
    return { ...pr, files: [], isRecord: false };
  }
}

/**
 * Review records of open PRs, read at each PR's head SHA. Only files that
 * match `reviewRecordGlobs` name reviewed SHAs: a run record or a verify note
 * is not a review, so it cannot mark a PR recorded.
 */
export function readRemoteRecordTexts(repo, recordPrs, { reviewGlobs = REVIEW_RECORD_GLOBS, gh = defaultGh, warn = () => {} } = {}) {
  const texts = [];
  for (const pr of recordPrs) {
    for (const p of prPaths(pr)) {
      if (!isReviewRecord(p, reviewGlobs)) continue;
      try {
        const raw = gh(["api", `repos/${repo}/contents/${p}?ref=${pr.headRefOid}`, "-H", "Accept: application/vnd.github.raw"]);
        texts.push(raw);
      } catch (err) {
        // A record we cannot read cannot skip anything. Fail closed to "review".
        if (!expectedMiss(err)) warn(`record read failed in ${repo}#${pr.number} (${short(err)})`);
      }
    }
  }
  return texts;
}

/**
 * Recorded tail. S is the newest commit of the PR that `heads` names. The PR
 * is recorded when every path changed from S to the head is a run record
 * (`tailGlobs`, record file type), old names of renames included. Returns S,
 * or "" for "review". Fail closed to "review" on a gh failure, on a compare
 * that is not ahead or identical, and on 300 files (GitHub cuts the compare
 * file list there).
 */
export function recordedTailBase(repo, pr, heads, { tailGlobs = RECORDED_TAIL_GLOBS, gh = defaultGh, warn = () => {} } = {}) {
  if (heads.size === 0) return "";
  let step = "commits read";
  try {
    const commits = gh(["api", "--paginate", `repos/${repo}/pulls/${pr.number}/commits?per_page=100`, "--jq", ".[].sha"]);
    const base = commits.split(/\s+/).filter(Boolean).findLast((sha) => isRecorded(sha, heads));
    if (!base) return "";
    step = "compare";
    const { status, files } = JSON.parse(gh(["api", `repos/${repo}/compare/${base}...${pr.headRefOid}`]));
    if ((status !== "ahead" && status !== "identical") || files.length >= 300) return "";
    const paths = files.flatMap((f) => (f.previous_filename ? [f.filename, f.previous_filename] : [f.filename]));
    return paths.every((p) => isRunRecord(p, tailGlobs)) ? base : "";
  } catch (err) {
    warn(`${step} failed (${short(err)})`);
    return "";
  }
}

function readLogin(gh, warn) {
  try {
    return gh(["api", "user", "-q", ".login"]).trim();
  } catch (err) {
    // Unknown user: no PR is our own, so no branch record counts.
    warn(`gh api user failed (${short(err)}): no PR counts as own, so own PRs stay eligible`);
    return "";
  }
}

/** OWNER/REPO#N refs in a PR body that point into another repo, as [repo, number]. */
export function crossRepoRefs(body, repo) {
  const refs = new Set();
  for (const m of String(body ?? "").matchAll(/\b([A-Za-z0-9-]+\/[A-Za-z0-9._-]+)#(\d+)\b/g)) {
    if (m[1].toLowerCase() !== repo.toLowerCase()) refs.add(`${m[1]}#${m[2]}`);
  }
  return [...refs].map((r) => r.split("#"));
}

/**
 * Review record texts in the branch of our own PR (source ""), and in the
 * branch of each open PR of ours in another repo that the body names (source
 * OWNER/REPO#N: a hand-port is reviewed there). A ref that cannot be read
 * adds nothing. REST only (no `gh pr view`), so a blocked GraphQL changes
 * nothing. The issues endpoint answers for an issue and for a PR, so a body
 * ref to an issue costs one call and stays quiet.
 */
function branchRecordTexts(repo, pr, { reviewGlobs, gh, me, warn }) {
  const found = [{ source: "", texts: readRemoteRecordTexts(repo, [pr], { reviewGlobs, gh, warn }) }];
  for (const [other, number] of crossRepoRefs(pr.body, repo)) {
    try {
      const ref = JSON.parse(gh(["api", `repos/${other}/issues/${number}`]));
      if (ref.pull_request && ref.state === "open" && ref.user?.login === me()) {
        const headRefOid = JSON.parse(gh(["api", `repos/${other}/pulls/${number}`])).head.sha;
        const files = changedPathsWithRenames(other, number, gh);
        found.push({ source: `${other}#${number}`, texts: readRemoteRecordTexts(other, [{ number, headRefOid, files }], { reviewGlobs, gh, warn }) });
      }
    } catch (err) {
      // A ref we cannot read cannot skip anything. A 404 is no expected miss
      // here: GitHub also gives it for a repo that the token cannot see.
      warn(`cross-repo ref read failed in ${other} (${short(err)})`);
    }
  }
  return found;
}

export function frontier(repo, { recordsDirs = [], remoteRecords = true, gh = defaultGh, globs = RECORD_GLOBS, tailGlobs = RECORDED_TAIL_GLOBS, reviewGlobs = REVIEW_RECORD_GLOBS } = {}) {
  // A caught gh failure that can keep a PR eligible is noted. A note about one
  // PR is shown only when that PR ends up eligible; a run-wide note always is.
  const notes = [];
  const warnAll = (text) => notes.push({ text });
  const warnFor = (pr) => (text) => notes.push({ number: pr.number, text });
  let login;
  const me = () => (login ??= readLogin(gh, warnAll));
  const own = (pr) => Boolean(pr.author?.login) && pr.author.login === me();
  // Own rule: our own PR with only run records (tailGlobs, record file types) is a record PR too.
  const prs = listOpenPrs(repo, gh).map((pr) => withRenameSources(repo, pr, { globs, tailGlobs: own(pr) ? tailGlobs : [], gh, warn: warnFor(pr) }));
  // Merged records are trusted. An open record PR counts only when it is ours.
  const texts = [];
  for (const d of recordsDirs) {
    const files = walkReviewRecords(d, reviewGlobs);
    // Zero records is often a subfolder given for the checkout root. Say so: a scheduled run has no other reader.
    if (files.length === 0) warnAll(`--records-dir "${d}" holds no review record (a *.md file that matches reviewRecordGlobs), so every PR stays eligible unless an open record PR names its head. Give the root of the checkout.`);
    for (const f of files) texts.push(readFileSync(f, "utf8"));
  }
  if (remoteRecords) {
    const recordPrs = prs.filter((p) => p.isRecord && own(p));
    const warn = (text) => warnAll(`${text}: a PR that it names stays eligible`);
    texts.push(...readRemoteRecordTexts(repo, recordPrs, { reviewGlobs, gh, warn }));
  }
  const recordedHeads = collectRecordedHeads(texts);
  const recordHit = (pr) => {
    // Branch records and the tail rule are for our own PRs only. A foreign PR
    // is recorded only by a record of its exact head, so it cannot skip its
    // review with a fake record or with a branch from a reviewed commit.
    if (!own(pr)) return null;
    // One lookup: reviewed SHA -> source ("" in this repo, or OWNER/REPO#N of a
    // linked PR). The first source of a SHA wins.
    const reviewed = new Map();
    const add = (shas, source) => shas.forEach((s) => reviewed.has(s) || reviewed.set(s, source));
    add(recordedHeads, "");
    if (remoteRecords) for (const b of branchRecordTexts(repo, pr, { reviewGlobs, gh, me, warn: warnFor(pr) })) add(collectRecordedHeads(b.texts), b.source);
    const hit = (reason, sha) => {
      const source = reviewed.get(coveringRecord(sha, reviewed));
      return { reason, recordedSha: sha, ...(source ? { recordedIn: source } : {}) };
    };
    if (isRecorded(pr.headRefOid, reviewed)) return hit("head", pr.headRefOid);
    const base = recordedTailBase(repo, pr, reviewed, { tailGlobs, gh, warn: warnFor(pr) });
    return base ? hit("tail", base) : null;
  };
  const r = selectReviewTargets(prs, { recordedHeads, globs, recordHit });
  const eligible = new Set(r.selected.map((p) => p.number));
  // One line per PR and cause: a line names the PR or repo, not the file, so the
  // same gh failure on five record files of one PR is one line.
  const lines = notes
    .filter((n) => n.number === undefined || eligible.has(n.number))
    .map((n) => `warning: ${n.number === undefined ? "" : `#${n.number} kept eligible: `}${n.text}`);
  r.warnings = [...new Set(lines)];
  return r;
}

/** stdout text for one frontier result: one group per outcome, or `--json`. */
export function report(r, { json = false } = {}) {
  const slim = (p) => ({ number: p.number, head: p.headRefOid, branch: p.headRefName, title: p.title });
  const hit = (p) => ({ ...slim(p), reason: p.reason, recordedSha: p.recordedSha, ...(p.recordedIn ? { recordedIn: p.recordedIn } : {}) });
  if (json) return JSON.stringify({ selected: r.selected.map(slim), records: r.records.map(slim), recorded: r.recorded.map(hit) }, null, 2);
  const lines = [];
  // A tail skip, or a record in a linked PR, says which SHA was reviewed and where.
  const note = (p) => (p.reason === "tail" || p.recordedIn ? `\treviewed ${p.recordedSha.slice(0, 7)}${p.recordedIn ? ` in ${p.recordedIn}` : ""}` : "");
  const show = (label, list) => {
    lines.push(`${label} (${list.length})`);
    for (const p of list) lines.push(`  #${p.number}\t${p.headRefOid.slice(0, 7)}\t${p.headRefName}${note(p)}`);
  };
  const by = (reason) => r.recorded.filter((p) => p.reason === reason);
  show("review-eligible", r.selected);
  show("record PRs (merge order only, never reviewed)", r.records);
  show("already recorded at this head (skipped)", by("head"));
  show("recorded by an earlier review, only record files since (skipped)", by("tail"));
  return lines.join("\n");
}

const USAGE = "usage: frontier.mjs --repo OWNER/REPO [--records-dir DIR] [--no-remote-records] [--json]";

/** The CLI. `gh`, `stdout` and `stderr` are injectable for tests. */
export function main(argv, { gh = defaultGh, stdout = console.log, stderr = console.error } = {}) {
  const args = { recordsDirs: [], remoteRecords: true, json: false, repo: "" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--repo") args.repo = argv[++i] ?? "";
    else if (a === "--records-dir") args.recordsDirs.push(argv[++i] ?? "");
    else if (a === "--no-remote-records") args.remoteRecords = false;
    else if (a === "--json") args.json = true;
    else if (a === "--help" || a === "-h") {
      stdout(USAGE);
      process.exit(0);
    } else {
      stderr(`unknown argument: ${a}`);
      process.exit(2);
    }
  }
  if (!args.repo) {
    stderr(USAGE);
    process.exit(2);
  }
  for (const d of args.recordsDirs) {
    if (!statSync(d, { throwIfNoEntry: false })?.isDirectory()) {
      stderr(`frontier: --records-dir "${d}" is not a directory`);
      process.exit(2);
    }
  }
  // A failure here reaches the top-level handler: one `frontier:` line, exit 1.
  const r = frontier(args.repo, { ...args, gh });
  stdout(report(r, { json: args.json }));
  // Exit 0: a warning only means "review", which is the safe side.
  for (const w of r.warnings) stderr(w);
}

if (isDirectRun) main(entryArgs);
