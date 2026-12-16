import type { CopilotAction, CopilotMessage } from "./types";
export function updateCopilotAction(messages: CopilotMessage[] | undefined, action: CopilotAction) {
  return messages?.map((m) => ({
    ...m,
    ...(m.actions ? { actions: m.actions.map((a) => (a.id === action.id ? action : a)) } : {}),
  }));
}
export type BubblePosition = { side: "left" | "right"; y: number };
export function snapBubble(
  x: number,
  y: number,
  width: number,
  height: number,
  composerTop?: number,
): BubblePosition {
  const max = Math.max(8, Math.min(height - 140, (composerTop ?? height) - 72));
  return { side: x + 28 < width / 2 ? "left" : "right", y: Math.max(8, Math.min(y, max)) };
}
