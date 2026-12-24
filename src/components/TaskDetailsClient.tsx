"use client";

import Link from "next/link";
import { useState } from "react";
import {
  OverdueBadge,
  PriorityBadge,
  RoleBadge,
  StatusBadge,
} from "@/components/StatusBadge";
import {
  formatCommentTimestamp,
  formatDeadlineDate,
  isTaskOverdue,
} from "@/lib/task-utils";
import type { Role, TaskCommentItem, TaskDetailItem, TaskStatus } from "@/types";

interface TaskDetailsClientProps {
  initialTask: TaskDetailItem;
  userRole: Role;
  initialNowMs: number;
}

export function TaskDetailsClient({
  initialTask,
  userRole,
  initialNowMs,
}: TaskDetailsClientProps) {
  const [task, setTask] = useState<TaskDetailItem>(initialTask);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [commentSuccess, setCommentSuccess] = useState<string | null>(null);

  const backHref = userRole === "ADMIN" ? "/admin/tasks" : "/employee";
  const overdue = isTaskOverdue(task.deadline, task.status, initialNowMs);

  const statusOptions: readonly TaskStatus[] =
    userRole === "ADMIN"
      ? ["PENDING", "IN_PROGRESS", "COMPLETED"]
      : ["IN_PROGRESS", "COMPLETED"];

  async function handleStatusUpdate(nextStatus: TaskStatus) {
    if (nextStatus === task.status) return;
    setUpdatingStatus(true);
    setStatusFeedback(null);

    try {
      const response = await fetch(`/api/tasks/${task.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      const data = (await response.json()) as {
        task?: { id: string; status: TaskStatus };
        error?: string;
      };

      if (!response.ok || !data.task) {
        setStatusFeedback({
          type: "error",
          message: data.error ?? "Unable to update task status.",
        });
        return;
      }

      setTask((prev) => ({ ...prev, status: data.task!.status }));
      setStatusFeedback({
        type: "success",
        message: `Task status updated to ${data.task.status.replace("_", " ")}.`,
      });
    } catch {
      setStatusFeedback({
        type: "error",
        message: "Network error while updating status.",
      });
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleCommentSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) {
      setCommentError("Please enter a short work update.");
      return;
    }

    setCommentError(null);
    setCommentSuccess(null);
    setPostingComment(true);

    try {
      const response = await fetch(`/api/tasks/${task.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: trimmed }),
      });

      const data = (await response.json()) as {
        comment?: TaskCommentItem;
        error?: string;
      };

      if (!response.ok || !data.comment) {
        setCommentError(data.error ?? "Failed to post work update.");
        return;
      }

      setTask((prev) => ({
        ...prev,
        comments: [data.comment!, ...prev.comments],
      }));
      setCommentText("");
      setCommentSuccess("Work update posted.");
    } catch {
      setCommentError("Network error while posting work update.");
    } finally {
      setPostingComment(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href={backHref}
          className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          &larr; Back to {userRole === "ADMIN" ? "Tasks" : "My Tasks"}
        </Link>
        <span className="font-mono text-xs text-slate-400">ID: {task.id}</span>
      </div>

      <div
        className={`rounded-xl border bg-white p-6 shadow-sm ${
          overdue ? "border-rose-300" : "border-slate-200"
        }`}
      >
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1
                className={`text-2xl font-bold ${
                  overdue ? "text-rose-700" : "text-slate-900"
                }`}
              >
                {task.title}
              </h1>
              {overdue && <OverdueBadge />}
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Assigned to {task.assignedTo.name} ({task.assignedTo.employeeId})
            </p>
          </div>
          <div className="flex items-center gap-2">
            <PriorityBadge priority={task.priority} />
            <StatusBadge status={task.status} />
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="space-y-6 md:col-span-2">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Description
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {task.description}
              </p>
            </div>

            {/* Status Update */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Update Task Status
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                {userRole === "EMPLOYEE"
                  ? "Mark this task as In Progress while working, or Completed when finished."
                  : "Update the current status for this task."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {statusOptions.map((statusOption) => {
                  const isCurrent = task.status === statusOption;
                  return (
                    <button
                      key={statusOption}
                      type="button"
                      disabled={updatingStatus || isCurrent}
                      onClick={() => handleStatusUpdate(statusOption)}
                      className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition disabled:cursor-default ${
                        isCurrent
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                      }`}
                    >
                      {statusOption === "IN_PROGRESS"
                        ? "In Progress"
                        : statusOption === "COMPLETED"
                          ? "Completed"
                          : "Pending"}
                    </button>
                  );
                })}
              </div>
              {statusFeedback && (
                <p
                  role="status"
                  className={`mt-2 text-xs font-medium ${
                    statusFeedback.type === "success"
                      ? "text-emerald-700"
                      : "text-rose-700"
                  }`}
                >
                  {statusFeedback.message}
                </p>
              )}
            </div>

            {/* Work Updates / Comments */}
            <div className="space-y-4 border-t border-slate-200 pt-5">
              <h2 className="text-sm font-semibold text-slate-900">
                Work Updates & Comments ({task.comments.length})
              </h2>

              <form onSubmit={handleCommentSubmit} className="space-y-3">
                <textarea
                  rows={3}
                  maxLength={500}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Add a short work update or note (max 500 characters)..."
                  aria-label="Work update comment"
                  className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                {commentError && (
                  <p role="alert" className="text-xs text-rose-700">
                    {commentError}
                  </p>
                )}
                {commentSuccess && (
                  <p role="status" className="text-xs font-medium text-emerald-700">
                    {commentSuccess}
                  </p>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400">
                    {commentText.length}/500
                  </span>
                  <button
                    type="submit"
                    disabled={postingComment}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {postingComment ? "Posting..." : "Add Work Update"}
                  </button>
                </div>
              </form>

              {task.comments.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 px-4 py-5 text-center text-xs text-slate-500">
                  No work updates added yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {task.comments.map((comment) => (
                    <div
                      key={comment.id}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            {comment.author.name}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            {comment.author.employeeId}
                          </span>
                          <RoleBadge role={comment.author.role} />
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {formatCommentTimestamp(comment.createdAt)}
                        </span>
                      </div>
                      <p className="mt-2 whitespace-pre-line text-sm text-slate-700">
                        {comment.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div
            className={`space-y-4 self-start rounded-lg border p-4 ${
              overdue
                ? "border-rose-200 bg-rose-50/60"
                : "border-slate-200 bg-slate-50"
            }`}
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Deadline
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <p
                  className={`text-sm font-semibold ${
                    overdue ? "text-rose-700" : "text-slate-900"
                  }`}
                >
                  {formatDeadlineDate(task.deadline)}
                </p>
                {overdue && <OverdueBadge />}
              </div>
              {overdue && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  This task is past its deadline.
                </p>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Attached PDF
              </p>
              {task.pdfPath ? (
                <div className="mt-2 space-y-2">
                  <p className="truncate rounded border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-700">
                    {task.pdfPath}
                  </p>
                  <a
                    href={`/api/tasks/${task.id}/pdf`}
                    className="block w-full rounded-lg bg-indigo-600 px-3 py-2 text-center text-xs font-semibold text-white transition hover:bg-indigo-700"
                  >
                    Download PDF
                  </a>
                </div>
              ) : (
                <p className="mt-1 text-sm text-slate-500">No PDF attached.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
