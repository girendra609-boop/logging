"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  OverdueBadge,
  PriorityBadge,
  StatusBadge,
} from "@/components/StatusBadge";
import { formatDeadlineDate, isTaskOverdue } from "@/lib/task-utils";
import type {
  SafeUser,
  TaskPriority,
  TaskStatus,
  TaskWithAssignee,
} from "@/types";

interface TaskManagementClientProps {
  initialTasks: TaskWithAssignee[];
  employees: SafeUser[];
  initialNowMs: number;
}

interface TaskFormState {
  title: string;
  description: string;
  assignedToId: string;
  deadline: string;
  priority: TaskPriority;
  status: TaskStatus;
  removePdf: boolean;
}

type DeadlineFilterValue = "all" | "overdue" | "today" | "upcoming";

export function TaskManagementClient({
  initialTasks,
  employees,
  initialNowMs,
}: TaskManagementClientProps) {
  const activeEmployees = employees.filter((e) => e.isActive);
  const defaultAssigneeId = activeEmployees[0]?.id ?? "";

  const [tasks, setTasks] = useState<TaskWithAssignee[]>(initialTasks);
  const [nowMs, setNowMs] = useState(initialNowMs);
  const [loadingList, setLoadingList] = useState(false);

  // Filters
  const [employeeFilter, setEmployeeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [deadlineFilter, setDeadlineFilter] =
    useState<DeadlineFilterValue>("all");
  const [deadlineDate, setDeadlineDate] = useState("");

  const [banner, setBanner] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Add / Edit modal state
  const [modalMode, setModalMode] = useState<"add" | "edit" | null>(null);
  const [editingTask, setEditingTask] = useState<TaskWithAssignee | null>(null);
  const [form, setForm] = useState<TaskFormState>({
    title: "",
    description: "",
    assignedToId: defaultAssigneeId,
    deadline: "",
    priority: "MEDIUM",
    status: "PENDING",
    removePdf: false,
  });
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittingForm, setSubmittingForm] = useState(false);

  // Delete modal state
  const [deleteTarget, setDeleteTarget] = useState<TaskWithAssignee | null>(
    null
  );
  const [submittingDelete, setSubmittingDelete] = useState(false);

  const isFirstRender = useRef(true);

  const fetchTasks = useCallback(
    async (
      nextEmployee: string,
      nextStatus: string,
      nextDeadlineFilter: DeadlineFilterValue,
      nextDeadlineDate: string
    ) => {
      setLoadingList(true);
      try {
        const params = new URLSearchParams();
        if (nextEmployee !== "ALL") params.set("employeeId", nextEmployee);
        if (nextStatus !== "ALL") params.set("status", nextStatus);
        if (nextDeadlineFilter !== "all") {
          params.set("deadlineFilter", nextDeadlineFilter);
        }
        if (nextDeadlineDate) {
          params.set("deadlineDate", nextDeadlineDate);
        }

        const response = await fetch(
          `/api/admin/tasks?${params.toString()}`,
          { cache: "no-store" }
        );
        const data = (await response.json()) as {
          tasks?: TaskWithAssignee[];
          error?: string;
        };

        if (!response.ok) {
          setBanner({
            type: "error",
            message: data.error ?? "Failed to load tasks.",
          });
          return;
        }

        setTasks(data.tasks ?? []);
        setNowMs(Date.now());
      } catch {
        setBanner({
          type: "error",
          message: "Unable to reach task management service.",
        });
      } finally {
        setLoadingList(false);
      }
    },
    []
  );

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    void fetchTasks(employeeFilter, statusFilter, deadlineFilter, deadlineDate);
  }, [
    employeeFilter,
    statusFilter,
    deadlineFilter,
    deadlineDate,
    fetchTasks,
  ]);

  function openAddModal() {
    setModalMode("add");
    setEditingTask(null);
    setForm({
      title: "",
      description: "",
      assignedToId: defaultAssigneeId,
      deadline: "",
      priority: "MEDIUM",
      status: "PENDING",
      removePdf: false,
    });
    setPdfFile(null);
    setFormError(null);
  }

  function openEditModal(task: TaskWithAssignee) {
    setModalMode("edit");
    setEditingTask(task);
    setForm({
      title: task.title,
      description: task.description,
      assignedToId: task.assignedToId,
      deadline: task.deadline.slice(0, 10),
      priority: task.priority,
      status: task.status,
      removePdf: false,
    });
    setPdfFile(null);
    setFormError(null);
  }

  function closeModal() {
    setModalMode(null);
    setEditingTask(null);
    setPdfFile(null);
    setFormError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSubmittingForm(true);

    try {
      const formData = new FormData();
      formData.set("title", form.title);
      formData.set("description", form.description);
      formData.set("assignedToId", form.assignedToId);
      formData.set("deadline", form.deadline);
      formData.set("priority", form.priority);
      formData.set("status", form.status);
      if (form.removePdf) {
        formData.set("removePdf", "true");
      }
      if (pdfFile) {
        formData.set("pdf", pdfFile);
      }

      const url =
        modalMode === "edit" && editingTask
          ? `/api/admin/tasks/${editingTask.id}`
          : "/api/admin/tasks";
      const method = modalMode === "edit" ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        body: formData,
      });

      const data = (await response.json()) as {
        task?: TaskWithAssignee;
        error?: string;
      };

      if (!response.ok) {
        setFormError(data.error ?? "Failed to save task.");
        return;
      }

      closeModal();
      setBanner({
        type: "success",
        message:
          modalMode === "edit"
            ? `Updated task "${data.task?.title ?? ""}".`
            : `Assigned task "${data.task?.title ?? ""}".`,
      });
      await fetchTasks(
        employeeFilter,
        statusFilter,
        deadlineFilter,
        deadlineDate
      );
    } catch {
      setFormError("Network error while saving task.");
    } finally {
      setSubmittingForm(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setSubmittingDelete(true);
    setBanner(null);

    try {
      const response = await fetch(`/api/admin/tasks/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = (await response.json()) as { error?: string };

      if (!response.ok) {
        setBanner({
          type: "error",
          message: data.error ?? "Unable to delete task.",
        });
        return;
      }

      const removedTitle = deleteTarget.title;
      setDeleteTarget(null);
      setBanner({
        type: "success",
        message: `Deleted task "${removedTitle}".`,
      });
      await fetchTasks(
        employeeFilter,
        statusFilter,
        deadlineFilter,
        deadlineDate
      );
    } catch {
      setBanner({
        type: "error",
        message: "Network error while deleting task.",
      });
    } finally {
      setSubmittingDelete(false);
    }
  }

  function resetFilters() {
    setEmployeeFilter("ALL");
    setStatusFilter("ALL");
    setDeadlineFilter("all");
    setDeadlineDate("");
  }

  const overdueCount = tasks.filter((t) =>
    isTaskOverdue(t.deadline, t.status, nowMs)
  ).length;

  const hasActiveFilters =
    employeeFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    deadlineFilter !== "all" ||
    deadlineDate !== "";

  // Include current assignee in edit modal even if that employee was later deactivated.
  const modalEmployeeOptions = employees.filter(
    (emp) => emp.isActive || emp.id === editingTask?.assignedToId
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Task Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Assign tasks to employees, attach PDF specifications stored in{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
              /uploads
            </code>
            , and track deadlines.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          disabled={activeEmployees.length === 0}
          title={
            activeEmployees.length === 0
              ? "Add an active employee before assigning tasks"
              : undefined
          }
          className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
        >
          + Assign Task
        </button>
      </div>

      {banner && (
        <div
          role="status"
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            banner.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          <span>{banner.message}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="ml-4 text-xs font-medium underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="filter-employee"
              className="block text-xs font-medium text-slate-600"
            >
              Employee
            </label>
            <select
              id="filter-employee"
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="ALL">All Employees</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.employeeId})
                  {emp.isActive ? "" : " - Inactive"}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-status"
              className="block text-xs font-medium text-slate-600"
            >
              Status
            </label>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-deadline"
              className="block text-xs font-medium text-slate-600"
            >
              Deadline Window
            </label>
            <select
              id="filter-deadline"
              value={deadlineFilter}
              onChange={(e) =>
                setDeadlineFilter(e.target.value as DeadlineFilterValue)
              }
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="all">All Deadlines</option>
              <option value="overdue">Overdue Only</option>
              <option value="today">Due Today</option>
              <option value="upcoming">Upcoming (7 days)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-deadline-date"
              className="block text-xs font-medium text-slate-600"
            >
              Due On or Before
            </label>
            <input
              id="filter-deadline-date"
              type="date"
              value={deadlineDate}
              onChange={(e) => setDeadlineDate(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex items-end justify-between gap-2">
            <div className="text-xs text-slate-500">
              <p>
                Showing <span className="font-semibold text-slate-800">{tasks.length}</span>{" "}
                task{tasks.length === 1 ? "" : "s"}
              </p>
              {overdueCount > 0 && (
                <p className="font-semibold text-rose-600">
                  {overdueCount} overdue
                </p>
              )}
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tasks Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Task</th>
                <th className="px-5 py-3.5">Assigned To</th>
                <th className="px-5 py-3.5">Deadline</th>
                <th className="px-5 py-3.5">Priority</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">PDF</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {tasks.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-10 text-center text-sm text-slate-500"
                  >
                    {loadingList
                      ? "Loading tasks..."
                      : "No tasks match the current filters."}
                  </td>
                </tr>
              ) : (
                tasks.map((task) => {
                  const overdue = isTaskOverdue(
                    task.deadline,
                    task.status,
                    nowMs
                  );
                  return (
                    <tr
                      key={task.id}
                      className={
                        overdue
                          ? "bg-rose-50/40 hover:bg-rose-50/70"
                          : "hover:bg-slate-50/70"
                      }
                    >
                      <td className="px-5 py-4">
                        <Link
                          href={`/tasks/${task.id}`}
                          className={`font-medium hover:underline ${
                            overdue ? "text-rose-700" : "text-slate-900"
                          }`}
                        >
                          {task.title}
                        </Link>
                        <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                          {task.description}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-slate-700">
                        {task.assignedTo.name}{" "}
                        <span className="text-xs text-slate-500">
                          ({task.assignedTo.employeeId})
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-xs font-semibold ${
                              overdue ? "text-rose-600" : "text-slate-700"
                            }`}
                          >
                            {formatDeadlineDate(task.deadline)}
                          </span>
                          {overdue && <OverdueBadge />}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <PriorityBadge priority={task.priority} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <StatusBadge status={task.status} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-xs">
                        {task.pdfPath ? (
                          <a
                            href={`/api/tasks/${task.id}/pdf`}
                            className="inline-flex items-center rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-indigo-600 hover:bg-indigo-50"
                          >
                            Download PDF
                          </a>
                        ) : (
                          <span className="text-slate-400">None</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-2 text-xs font-medium">
                          <Link
                            href={`/tasks/${task.id}`}
                            className="rounded-md border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-slate-100"
                          >
                            View
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEditModal(task)}
                            className="rounded-md border border-indigo-200 px-2.5 py-1 text-indigo-700 hover:bg-indigo-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(task)}
                            className="rounded-md border border-rose-200 px-2.5 py-1 text-rose-700 hover:bg-rose-50"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Task Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {modalMode === "add" ? "Assign New Task" : "Edit Task"}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="text-sm text-slate-500 hover:text-slate-700"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="task-title"
                  className="block text-xs font-medium text-slate-700"
                >
                  Task Title
                </label>
                <input
                  id="task-title"
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="Q4 Compliance Audit"
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="task-description"
                  className="block text-xs font-medium text-slate-700"
                >
                  Description
                </label>
                <textarea
                  id="task-description"
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Describe task deliverables and instructions..."
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="task-assignee"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Assign To Employee
                  </label>
                  <select
                    id="task-assignee"
                    required
                    value={form.assignedToId}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        assignedToId: e.target.value,
                      }))
                    }
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    {modalEmployeeOptions.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.employeeId})
                        {emp.isActive ? "" : " - Inactive"}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="task-deadline"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Deadline
                  </label>
                  <input
                    id="task-deadline"
                    type="date"
                    required
                    value={form.deadline}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, deadline: e.target.value }))
                    }
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="task-priority"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Priority
                  </label>
                  <select
                    id="task-priority"
                    value={form.priority}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        priority: e.target.value as TaskPriority,
                      }))
                    }
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="URGENT">URGENT</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="task-status"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Status
                  </label>
                  <select
                    id="task-status"
                    value={form.status}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        status: e.target.value as TaskStatus,
                      }))
                    }
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="PENDING">Pending</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="task-pdf"
                  className="block text-xs font-medium text-slate-700"
                >
                  Attach PDF (optional, max 10 MB)
                </label>
                <input
                  id="task-pdf"
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => {
                    const selected = e.target.files?.[0] ?? null;
                    setPdfFile(selected);
                    if (selected) {
                      setForm((prev) => ({ ...prev, removePdf: false }));
                    }
                  }}
                  className="mt-1 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border file:border-slate-300 file:bg-slate-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-100"
                />

                {modalMode === "edit" && editingTask?.pdfPath && !pdfFile && (
                  <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                    <span className="truncate font-mono text-slate-700">
                      Current: {editingTask.pdfPath}
                    </span>
                    <label className="ml-3 flex shrink-0 items-center gap-1.5 text-rose-700">
                      <input
                        type="checkbox"
                        checked={form.removePdf}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            removePdf: e.target.checked,
                          }))
                        }
                      />
                      Remove PDF
                    </label>
                  </div>
                )}
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
                >
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingForm}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {submittingForm
                    ? "Saving..."
                    : modalMode === "add"
                      ? "Create Task"
                      : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Delete Task</h2>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-slate-900">
                {deleteTarget.title}
              </span>
              ? This will remove the task and its work updates.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingDelete}
                onClick={handleDeleteConfirm}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {submittingDelete ? "Deleting..." : "Delete Task"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
