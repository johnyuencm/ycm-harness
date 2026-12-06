# 11-INVENTORY-cursor — Example Task model slugs

Audience: commanders in a **Cursor** session only. Do not load this file from
Claude Code or Codex.
Canonical for Cursor. When slugs change, update this file first.
If `plugin/skills/ycm-harness-work/commander-dispatch.md` is present, update it next.
This public checkout does not ship that file.
Parent protocol: `10-DISPATCH.md` (tiers + dispatch rules). Re-verify on slug
error per `10-DISPATCH.md` §8.

**Verified 2026-12-06** against the Cursor Task allowlist:
`composer-2.5`, `composer-2.5-fast`, `cursor-grok-4.6-low`,
`cursor-grok-4.6-medium`, `cursor-grok-4.6-high`, `cursor-grok-4.6-xhigh`,
`grok-4.7-low`, `grok-4.7-medium`, `grok-4.7-high`, `grok-4.7-xhigh`.
`cursor-grok-4.5-high` was not in that list.

| Tier          | Example slug            | Use for                                              |
| ------------- | ----------------------- | ---------------------------------------------------- |
| FAST          | `composer-2.5`          | explore / file finding / repo scans only             |
| MID (default) | `grok-4.7-high`         | implementation, refactors, research, standard review |
| HIGH          | `grok-4.7-xhigh`        | hard debugging, architecture, escalations            |
| MAX           | `cursor-grok-4.6-xhigh` | taste / adversarial review (other Grok line)         |

Suggested pattern: use a strong general slug for most Task/subagent work;
restrict explore-only agents to a cheaper/faster explore slug (and its
allowlist fallback if required).

Effort in Cursor is encoded in the slug (`-low`, `-medium`, `-high`, `-xhigh`).
Composer also has `-fast`. There is no `-max` suffix.
Choosing the slug chooses the effort. Name `model` on every Task dispatch.
`inherit` is not a tier pick.

Subagent types (`subagent_type`): `explore` (read-only; thoroughness
quick/medium/very thorough), `generalPurpose` (implementation),
`docs-researcher`, `code-reviewer`, `best-of-n-runner`, `shell`,
`browser-use`. Flags: `readonly: true` for verification;
`run_in_background: true`; multiple Task calls in one message = parallel.
