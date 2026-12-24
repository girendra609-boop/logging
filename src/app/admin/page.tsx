import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import {
  ActiveBadge,
  OverdueBadge,
  PriorityBadge,
  StatusBadge,
} from "@/components/StatusBadge";
import { requireAdmin } from "@/lib/auth";
import { listEmployees } from "@/lib/employees";
import { formatDeadlineDate, isTaskOverdue } from "@/lib/task-utils";
import { listAdminTasks } from "@/lib/tasks";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const session = await requireAdmin();
  const [{ employees, counts }, tasks] = await Promise.all([
    listEmployees({ status: "all" }),
    listAdminTasks(),
  ]);
  const nowMs = Date.now();

  const stats = [
    { label: "Total Employees", value: counts.all },
    { label: "Active Employees", value: counts.active },
    { label: "Total Assigned Tasks", value: tasks.length },
    {
      label: "Overdue Tasks",
      value: tasks.filter((t) => isTaskOverdue(t.deadline, t.status, nowMs))
        .length,
    },
  ];

  return (
    <AppShell user={session} activeNav="dashboard">
      <div className="space-y-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Admin Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Supervisor overview across employees and assigned tasks.
            </p>
          </div>
          <div className="flex gap-3">
            <Link
              href="/admin/employees"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Manage Employees
            </Link>
            <Link
              href="/admin/tasks"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Manage Tasks
            </Link>
          </div>
        </div>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((item) => {
            const isOverdueCard =
              item.label === "Overdue Tasks" && item.value > 0;
            return (
              <div
                key={item.label}
                className={`rounded-xl border p-5 shadow-sm ${
                  isOverdueCard
                    ? "border-rose-200 bg-rose-50/50"
                    : "border-slate-200 bg-white"
                }`}
              >
                <p className="text-sm font-medium text-slate-500">
                  {item.label}
                </p>
                <p
                  className={`mt-2 text-3xl font-bold ${
                    isOverdueCard ? "text-rose-600" : "text-slate-900"
                  }`}
                >
                  {item.value}
                </p>
              </div>
            );
          })}
        </section>

        <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Recent Tasks
              </h2>
              <Link
                href="/admin/tasks"
                className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
              >
                View all
              </Link>
            </div>
            <div className="divide-y divide-slate-200">
              {tasks.slice(0, 6).map((task) => {
                const overdue = isTaskOverdue(
                  task.deadline,
                  task.status,
                  nowMs
                );
                return (
                  <div
                    key={task.id}
                    className={`flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center ${
                      overdue ? "bg-rose-50/40" : ""
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/tasks/${task.id}`}
                          className={`font-medium hover:underline ${
                            overdue
                              ? "text-rose-700"
                              : "text-slate-900 hover:text-indigo-600"
                          }`}
                        >
                          {task.title}
                        </Link>
                        {overdue && <OverdueBadge />}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Assigned to {task.assignedTo.name} (
                        {task.assignedTo.employeeId}) ·{" "}
                        <span
                          className={
                            overdue ? "font-semibold text-rose-600" : ""
                          }
                        >
                          Due {formatDeadlineDate(task.deadline)}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <PriorityBadge priority={task.priority} />
                      <StatusBadge status={task.status} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Employee Directory
              </h2>
              <Link
                href="/admin/employees"
                className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
              >
                Manage
              </Link>
            </div>
            <div className="divide-y divide-slate-200">
              {employees.map((employee) => (
                <div
                  key={employee.id}
                  className="flex items-center justify-between px-5 py-3.5"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {employee.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {employee.employeeId} · {employee.email}
                    </p>
                  </div>
                  <ActiveBadge isActive={employee.isActive} />
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
