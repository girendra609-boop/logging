import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import {
  OverdueBadge,
  PriorityBadge,
  StatusBadge,
} from "@/components/StatusBadge";
import { requireAuth } from "@/lib/auth";
import { formatDeadlineDate, isTaskOverdue } from "@/lib/task-utils";
import { listTasksForEmployee } from "@/lib/tasks";

export const dynamic = "force-dynamic";

export default async function EmployeeDashboardPage() {
  const session = await requireAuth();
  const myTasks = await listTasksForEmployee(session.id);
  const nowMs = Date.now();

  const pendingCount = myTasks.filter((t) => t.status === "PENDING").length;
  const inProgressCount = myTasks.filter(
    (t) => t.status === "IN_PROGRESS"
  ).length;
  const completedCount = myTasks.filter((t) => t.status === "COMPLETED").length;
  const overdueCount = myTasks.filter((t) =>
    isTaskOverdue(t.deadline, t.status, nowMs)
  ).length;

  return (
    <AppShell user={session} activeNav="my-tasks">
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Employee Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Welcome back, {session.name}. You can view only tasks assigned to
            your account ({session.employeeId}).
          </p>
        </div>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Pending</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {pendingCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">In Progress</p>
            <p className="mt-2 text-3xl font-bold text-indigo-600">
              {inProgressCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Completed</p>
            <p className="mt-2 text-3xl font-bold text-emerald-600">
              {completedCount}
            </p>
          </div>
          <div
            className={`rounded-xl border p-5 shadow-sm ${
              overdueCount > 0
                ? "border-rose-200 bg-rose-50/50"
                : "border-slate-200 bg-white"
            }`}
          >
            <p className="text-sm font-medium text-slate-500">Overdue</p>
            <p
              className={`mt-2 text-3xl font-bold ${
                overdueCount > 0 ? "text-rose-600" : "text-slate-900"
              }`}
            >
              {overdueCount}
            </p>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              My Assigned Tasks
            </h2>
          </div>

          {myTasks.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              No tasks are currently assigned to you.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {myTasks.map((task) => {
                const overdue = isTaskOverdue(
                  task.deadline,
                  task.status,
                  nowMs
                );
                return (
                  <div
                    key={task.id}
                    className={`flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center ${
                      overdue ? "bg-rose-50/40" : ""
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/tasks/${task.id}`}
                          className={`text-base font-medium hover:underline ${
                            overdue
                              ? "text-rose-700"
                              : "text-slate-900 hover:text-indigo-600"
                          }`}
                        >
                          {task.title}
                        </Link>
                        {overdue && <OverdueBadge />}
                      </div>
                      <p className="text-sm text-slate-600">
                        {task.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <span
                          className={
                            overdue
                              ? "font-semibold text-rose-600"
                              : "font-medium text-slate-600"
                          }
                        >
                          Deadline: {formatDeadlineDate(task.deadline)}
                        </span>
                        {task.pdfPath && (
                          <a
                            href={`/api/tasks/${task.id}/pdf`}
                            className="font-medium text-indigo-600 hover:underline"
                          >
                            Download PDF ({task.pdfPath})
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <PriorityBadge priority={task.priority} />
                      <StatusBadge status={task.status} />
                      <Link
                        href={`/tasks/${task.id}`}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Open Task
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
