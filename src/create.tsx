import { Action, ActionPanel, Form, Toast, popToRoot, showToast } from "@raycast/api";
import { create } from "./bd";

export default function Command() {
  return (
    <Form
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="File Bead"
            onSubmit={async (v: { title: string; description: string; priority: string; assignee: string; type: string }) => {
              if (!v.title?.trim()) return void showToast({ style: Toast.Style.Failure, title: "a bead needs a title" });
              const t = await showToast({ style: Toast.Style.Animated, title: "filing…" });
              try {
                const id = await create({ title: v.title.trim(), description: v.description, priority: v.priority, assignee: v.assignee, type: v.type });
                t.style = Toast.Style.Success;
                t.title = `filed ${id}`;
                await popToRoot();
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
      <Form.TextField id="title" title="Title" placeholder="what needs doing" autoFocus />
      <Form.TextArea id="description" title="Description" placeholder="context, links, acceptance — optional" />
      <Form.Dropdown id="priority" title="Priority" defaultValue="2">
        {["0", "1", "2", "3", "4"].map((p) => (
          <Form.Dropdown.Item key={p} value={p} title={`p${p}${p === "0" ? " — critical" : p === "2" ? " — normal" : p === "4" ? " — someday" : ""}`} />
        ))}
      </Form.Dropdown>
      <Form.Dropdown id="type" title="Type" defaultValue="task">
        {["task", "bug", "feature", "chore", "epic", "decision"].map((t) => (
          <Form.Dropdown.Item key={t} value={t} title={t} />
        ))}
      </Form.Dropdown>
      <Form.TextField id="assignee" title="Assignee" placeholder="a name, e.g. an agent — optional" />
    </Form>
  );
}
