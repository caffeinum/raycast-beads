import { Action, ActionPanel, Color, Form, Icon, List, Toast, showToast, useNavigation } from "@raycast/api";
import { useCallback, useEffect, useState } from "react";
import { ago, Bead, claim, close, comment, comments, GLYPH, listBeads, readyBeads, setStatus } from "./bd";

const STATUS_ORDER = ["in_progress", "blocked", "open", "deferred"];
const TINT: Record<string, Color> = { in_progress: Color.Blue, blocked: Color.Red, open: Color.SecondaryText, deferred: Color.Purple };

export function BeadList({ ready = false }: { ready?: boolean }) {
  const [beads, setBeads] = useState<Bead[] | undefined>();
  const [error, setError] = useState<string | undefined>();
  const load = useCallback(async () => {
    try {
      setBeads(await (ready ? readyBeads() : listBeads()));
      setError(undefined);
    } catch (e) {
      setError((e as Error).message);
      setBeads([]);
    }
  }, [ready]);
  useEffect(() => void load(), [load]);

  const act = async (label: string, fn: () => Promise<void>) => {
    const t = await showToast({ style: Toast.Style.Animated, title: label });
    try {
      await fn();
      t.style = Toast.Style.Success;
      await load();
    } catch (e) {
      t.style = Toast.Style.Failure;
      t.title = "bd refused";
      t.message = (e as Error).message; // e.g. "cannot close X: blocked by open issues [...]"
    }
  };

  const groups = STATUS_ORDER.map((s) => ({ status: s, items: (beads ?? []).filter((b) => b.status === s) })).filter((g) => g.items.length);
  const stray = (beads ?? []).filter((b) => !STATUS_ORDER.includes(b.status));
  if (stray.length) groups.push({ status: "other", items: stray });

  return (
    <List isLoading={beads === undefined} searchBarPlaceholder={ready ? "Ready to start…" : "Search open beads…"}>
      {error ? (
        <List.EmptyView icon={Icon.ExclamationMark} title="bd failed" description={error} />
      ) : beads?.length === 0 ? (
        <List.EmptyView icon={Icon.Checkmark} title={ready ? "Nothing ready" : "No open beads"} description="⌘N files one" />
      ) : (
        groups.map((g) => (
          <List.Section key={g.status} title={`${GLYPH[g.status] ?? "?"} ${g.status.replace("_", " ")}`} subtitle={String(g.items.length)}>
            {g.items.map((b) => (
              <List.Item
                key={b.id}
                title={b.title}
                subtitle={b.id}
                keywords={[b.id, b.assignee ?? "", b.created_by ?? ""]}
                accessories={[
                  ...(b.assignee ? [{ tag: { value: b.assignee, color: Color.Blue }, tooltip: "assignee" }] : []),
                  ...(b.comment_count ? [{ text: `💬 ${b.comment_count}` }] : []),
                  ...(b.dependency_count ? [{ text: `⛓ ${b.dependency_count}`, tooltip: "has dependencies" }] : []),
                  ...(b.priority !== undefined ? [{ tag: { value: `p${b.priority}`, color: TINT[b.status] ?? Color.SecondaryText } }] : []),
                  { text: ago(b.updated_at), tooltip: `updated · created by ${b.created_by ?? "?"}` },
                ]}
                detail={<Detail bead={b} />}
                actions={
                  <ActionPanel>
                    <ActionPanel.Section title={b.id}>
                      {b.status !== "in_progress" && <Action title="Claim (start)" icon={Icon.Play} onAction={() => act(`claiming ${b.id}`, () => claim(b.id))} />}
                      <Action title="Close" icon={Icon.Checkmark} shortcut={{ modifiers: ["cmd"], key: "d" }} onAction={() => act(`closing ${b.id}`, () => close(b.id, "closed from Raycast"))} />
                      {b.status !== "blocked" && <Action title="Mark Blocked" icon={Icon.Stop} onAction={() => act(`blocking ${b.id}`, () => setStatus(b.id, "blocked"))} />}
                      {b.status !== "open" && <Action title="Back to Open" icon={Icon.Circle} onAction={() => act(`reopening ${b.id}`, () => setStatus(b.id, "open"))} />}
                      <Action.Push title="Comment…" icon={Icon.Bubble} shortcut={{ modifiers: ["cmd"], key: "return" }} target={<CommentForm bead={b} onDone={load} />} />
                    </ActionPanel.Section>
                    <ActionPanel.Section>
                      <Action.CopyToClipboard title="Copy Id" content={b.id} shortcut={{ modifiers: ["cmd"], key: "c" }} />
                      <Action.CopyToClipboard title="Copy `bd show` Command" content={`bd show ${b.id}`} />
                      <Action title="Refresh" icon={Icon.ArrowClockwise} shortcut={{ modifiers: ["cmd"], key: "r" }} onAction={load} />
                    </ActionPanel.Section>
                  </ActionPanel>
                }
              />
            ))}
          </List.Section>
        ))
      )}
    </List>
  );
}

function Detail({ bead }: { bead: Bead }) {
  const [cs, setCs] = useState<string>("");
  useEffect(() => {
    if (!bead.comment_count) return;
    comments(bead.id)
      .then((list) => setCs(list.map((c) => `**${c.author}** · ${ago(c.created_at)} ago\n\n${c.text}`).join("\n\n---\n\n")))
      .catch((e) => setCs(`_couldn't load comments: ${(e as Error).message}_`));
  }, [bead.id, bead.comment_count]);
  const md = [`## ${bead.title}`, bead.description ?? "_no description_", cs ? `### Comments\n\n${cs}` : ""].filter(Boolean).join("\n\n");
  return (
    <List.Item.Detail
      markdown={md}
      metadata={
        <List.Item.Detail.Metadata>
          <List.Item.Detail.Metadata.Label title="id" text={bead.id} />
          <List.Item.Detail.Metadata.Label title="status" text={bead.status} />
          {bead.priority !== undefined && <List.Item.Detail.Metadata.Label title="priority" text={`p${bead.priority}`} />}
          {bead.issue_type && <List.Item.Detail.Metadata.Label title="type" text={bead.issue_type} />}
          {bead.assignee && <List.Item.Detail.Metadata.Label title="assignee" text={bead.assignee} />}
          {bead.parent && <List.Item.Detail.Metadata.Label title="parent" text={bead.parent} />}
          <List.Item.Detail.Metadata.Label title="created" text={`${ago(bead.created_at)} ago${bead.created_by ? ` by ${bead.created_by}` : ""}`} />
          <List.Item.Detail.Metadata.Label title="updated" text={`${ago(bead.updated_at)} ago`} />
        </List.Item.Detail.Metadata>
      }
    />
  );
}

function CommentForm({ bead, onDone }: { bead: Bead; onDone: () => Promise<void> }) {
  const { pop } = useNavigation();
  return (
    <Form
      navigationTitle={`Comment on ${bead.id}`}
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Add Comment"
            onSubmit={async (v: { text: string }) => {
              if (!v.text?.trim()) return;
              const t = await showToast({ style: Toast.Style.Animated, title: "commenting…" });
              try {
                await comment(bead.id, v.text.trim());
                t.style = Toast.Style.Success;
                t.title = "comment added";
                await onDone();
                pop();
              } catch (e) {
                t.style = Toast.Style.Failure;
                t.title = "bd refused";
                t.message = (e as Error).message;
              }
            }}
          />
        </ActionPanel>
      }
    >
      <Form.Description title={bead.id} text={bead.title} />
      <Form.TextArea id="text" title="Comment" placeholder="what's the news on this one?" autoFocus />
    </Form>
  );
}

export default function Command() {
  return <BeadList />;
}
