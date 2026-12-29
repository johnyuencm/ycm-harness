import path from "node:path";
import { jsonConfig, type ClientConfig } from "./client-config.js";

/**
 * The Codex hooks live in ~/.codex/hooks.json, not in the plugin. Codex ties the approval of a
 * plugin hook to a hash of every plugin file, so each plugin update cancels it. The approval of a
 * hook in hooks.json covers only its definition. The commands run the scripts in the marketplace
 * folder, which Codex updates in place, so the definition stays the same after an update.
 */
const CODEX_HOOKS = [
  { event: "SessionStart", matcher: "startup|resume|clear", script: "session-start-hook.mjs" },
  { event: "Stop", matcher: "*", script: "stop-hook.mjs" },
  { event: "UserPromptSubmit", script: "ste-reminder-hook.mjs" },
] as const;

/** A harness command: the Node command (group 1), then one quoted script path (a git marketplace has `plugin`, a copied one `plugins/ycm-harness`). Another program (bash) is the user's hook. */
const HARNESS_COMMAND = /^((?:.*[\\/"' ])?node(?:\.exe)?["']?) "(?:[^"]|\\")*[\\/](?:plugin|plugins[\\/]ycm-harness)[\\/]scripts[\\/](?:session-start|stop|ste-reminder)-hook\.mjs"$/;

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => !!value && typeof value === "object" && !Array.isArray(value);

function nodeCommandOf(hook: unknown): string | undefined {
  return isObject(hook) && typeof hook.command === "string" ? HARNESS_COMMAND.exec(hook.command)?.[1] : undefined;
}

const hooksOf = (group: unknown): unknown[] => (isObject(group) && Array.isArray(group.hooks) ? group.hooks : []);
const hasHarnessHook = (group: unknown) => hooksOf(group).some((hook) => nodeCommandOf(hook) !== undefined);

/** The group with no harness hook, or nothing when only harness hooks were in it. */
function userPart(group: unknown): unknown[] {
  if (!hasHarnessHook(group)) return [group];
  const rest = hooksOf(group).filter((hook) => nodeCommandOf(hook) === undefined);
  return rest.length > 0 ? [{ ...(group as Json), hooks: rest }] : [];
}

/** `root` can be a Windows path under WSL, so its own form picks the path rules. */
function scriptPath(root: string, plugin: string, script: string): string {
  if (/^(?:[A-Za-z]:|\\\\)/.test(root)) return path.win32.join(root, plugin, "scripts", script);
  return path.posix.join(root, plugin, "scripts", script).replace(/[\\$`"]/g, "\\$&");
}

/** hooks.json with the harness hooks of the marketplace folder `root`, which has the plugin in its folder `plugin`. */
export function codexHooksConfig(file: string, backupDir: string, root: string, plugin = "plugin"): ClientConfig {
  return jsonConfig({
    label: "codex hooks",
    file,
    backupDir,
    plan(value) {
      if (value.hooks !== undefined && !isObject(value.hooks)) return { reason: '"hooks" is not an object', next: 'set "hooks" to an object by hand, for example {}' };
      const hooks: Json = { ...value.hooks };
      for (const { event } of CODEX_HOOKS) {
        if (hooks[event] !== undefined && !Array.isArray(hooks[event])) return { reason: `"${event}" is not a list`, next: `set "${event}" to a list by hand, for example []` };
      }
      // A user can put a full Node path in a command (Codex with no node on PATH): keep it.
      const node = Object.values(hooks).flatMap((groups) => (Array.isArray(groups) ? groups : [])).flatMap(hooksOf).map(nodeCommandOf).find(Boolean) ?? "node";
      const wanted: Json = {};
      for (const { event, script, ...matcher } of CODEX_HOOKS) {
        const group = { ...matcher, hooks: [{ type: "command", command: `${node} "${scriptPath(root, plugin, script)}"`, async: false }] };
        wanted[event] = [group];
        const groups = (hooks[event] ?? []) as unknown[];
        // Codex keys an approval by position, so a user group keeps its place: ours goes where it was, or last.
        const at = groups.findIndex(hasHarnessHook);
        hooks[event] = at < 0 ? [...groups, group] : [...groups.slice(0, at), ...userPart(groups[at]), group, ...groups.slice(at + 1).flatMap(userPart)];
      }
      return { want: { ...value, hooks }, handEdit: `add these hooks by hand: ${JSON.stringify(wanted)}` };
    },
    userValues(value) {
      const events = Object.entries(isObject(value.hooks) ? value.hooks : {})
        .map(([event, groups]) => [event, Array.isArray(groups) ? groups.flatMap(userPart) : groups] as const)
        .filter(([, groups]) => !Array.isArray(groups) || groups.length > 0);
      return { ...value, hooks: Object.fromEntries(events) };
    },
  });
}
