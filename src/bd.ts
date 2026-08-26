/**
 * The one seam to beads: every command shells out to the `bd` CLI and reads its --json. No db files
 * are touched — dolt's format is bd's business — and the extension never joins anything: it is
 * just another reader/writer of the same db your agents and terminals use.
 *
 * Raycast runs commands with a MINIMAL PATH (no shell rc, no homebrew), so bd is invoked by absolute
 * path from a preference; BEADS_DIR is set explicitly so the extension can't drift onto a repo-local
 * .beads that happens to sit in some cwd.
 */
import { getPreferenceValues } from "@raycast/api";
import { execFile } from "node:child_process";
import { homedir } from "node:os";
import { promisify } from "node:util";

const run = promisify(execFile);

interface Prefs {
  bdPath?: string;
  beadsDir?: string;
  actor?: string;
}

export interface Bead {
  id: string;
  title: string;
  status: string;
  priority?: number;
  assignee?: string;
  description?: string;
  parent?: string;
  issue_type?: string;
  created_at?: string;
  created_by?: string;
  updated_at?: string;
  comment_count?: number;
  dependency_count?: number;
}

export interface Comment {
  author: string;
  text: string;
  created_at: string;
}

const tilde = (p: string): string => (p.startsWith("~") ? homedir() + p.slice(1) : p);

function env(): NodeJS.ProcessEnv {
  const p = getPreferenceValues<Prefs>();
  const e: NodeJS.ProcessEnv = { ...process.env, PATH: `${process.env.PATH ?? ""}:/opt/homebrew/bin:/usr/local/bin:${homedir()}/.local/bin` };
  if (p.beadsDir?.trim()) e.BEADS_DIR = tilde(p.beadsDir.trim());
  if (p.actor?.trim()) e.BEADS_ACTOR = p.actor.trim();
  return e;
}

export async function bd(args: string[]): Promise<string> {
  const bin = tilde(getPreferenceValues<Prefs>().bdPath?.trim() || "bd");
  try {
    const { stdout } = await run(bin, args, { env: env(), timeout: 30_000, maxBuffer: 8 * 1024 * 1024 });
    return stdout;
  } catch (e) {
    const err = e as { stderr?: string; message: string; code?: string };
    if (err.code === "ENOENT") throw new Error(`bd not found at ${bin} — set "bd binary" in the extension preferences`);
    throw new Error((err.stderr || err.message).trim().split("\n")[0]);
  }
}

/** Open work: bd's default list (open + in_progress + blocked). */
export async function listBeads(): Promise<Bead[]> {
  return parse(await bd(["list", "--json"]));
}

/** What could be started now — no open blockers, not deferred. */
export async function readyBeads(): Promise<Bead[]> {
  return parse(await bd(["ready", "--json"]));
}

function parse(json: string): Bead[] {
  const v: unknown = JSON.parse(json || "[]");
  if (!Array.isArray(v)) throw new Error("bd did not return a list");
  return v.filter((r): r is Bead => !!r && typeof r === "object" && typeof (r as Bead).id === "string" && typeof (r as Bead).title === "string");
}

export async function comments(id: string): Promise<Comment[]> {
  const v: unknown = JSON.parse((await bd(["comments", id, "--json"])) || "[]");
  return Array.isArray(v) ? (v as Comment[]) : [];
}

export async function setStatus(id: string, status: "open" | "in_progress" | "blocked"): Promise<void> {
  await bd(["update", id, "--status", status]);
}
export async function claim(id: string): Promise<void> {
  await bd(["update", id, "--claim"]); // assignee = you, status = in_progress, atomic
}
export async function close(id: string, reason?: string): Promise<void> {
  await bd(["close", id, ...(reason ? ["--reason", reason] : [])]);
}
export async function comment(id: string, text: string): Promise<void> {
  await bd(["comment", id, text]);
}
export async function create(o: { title: string; description?: string; priority?: string; assignee?: string; type?: string }): Promise<string> {
  const args = ["create", o.title, "--silent"];
  if (o.description?.trim()) args.push("-d", o.description.trim());
  if (o.priority) args.push("-p", o.priority);
  if (o.assignee?.trim()) args.push("-a", o.assignee.trim());
  if (o.type && o.type !== "task") args.push("-t", o.type);
  const out = (await bd(args)).trim().split("\n").pop() ?? "";
  if (!out) throw new Error("bd create returned no id");
  return out;
}

export const GLYPH: Record<string, string> = { open: "○", in_progress: "◐", blocked: "●", deferred: "❄", closed: "✓" };

export function ago(iso?: string): string {
  const t = Date.parse(iso ?? "");
  if (!Number.isFinite(t)) return "";
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.round(s / 60)}m` : s < 86400 ? `${Math.round(s / 3600)}h` : `${Math.round(s / 86400)}d`;
}
