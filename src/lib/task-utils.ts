import type { TaskStatus } from "@/types";

export function isTaskOverdue(
  deadline: string | Date,
  status: TaskStatus | string,
  nowMs: number = Date.now()
): boolean {
  if (status === "COMPLETED") return false;
  const deadlineMs =
    deadline instanceof Date ? deadline.getTime() : new Date(deadline).getTime();
  return Number.isFinite(deadlineMs) && deadlineMs < nowMs;
}

export function formatDeadlineDate(deadline: string | Date): string {
  const date = deadline instanceof Date ? deadline : new Date(deadline);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function formatCommentTimestamp(isoString: string): string {
  return new Date(isoString).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
}
