// Which panels a user action changes. Pure rules; the store applies them and PanelFocus renders them,
// so the rep can tell fresh results from data left over from an earlier click or prompt.
export type Panel = "nbs" | "order" | "plan" | "related";
export type FocusAction =
  | "run-agent"
  | "run-playbook"
  | "select-deal"
  | "pin-record"
  | "execute-order"
  | "toggle-task"
  | "create-record";

const TOUCHES: Record<FocusAction, Panel[]> = {
  "run-agent": ["nbs", "order"],
  "run-playbook": ["nbs", "order", "related"],
  "select-deal": ["nbs", "order", "related"],
  "pin-record": ["related"],
  "execute-order": ["order"],
  "toggle-task": ["plan"],
  "create-record": ["related"],
};

export const panelsTouchedBy = (a: FocusAction): Panel[] => TOUCHES[a];

export type PanelStatus = "idle" | "updated" | "stale";

/** idle: nothing clicked yet. updated: this click changed it. stale: unchanged by the last click. */
export function panelStatus(panel: Panel, touched: Panel[]): PanelStatus {
  if (touched.length === 0) return "idle";
  return touched.includes(panel) ? "updated" : "stale";
}
