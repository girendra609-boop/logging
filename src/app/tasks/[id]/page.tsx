import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { TaskDetailsClient } from "@/components/TaskDetailsClient";
import { requireAuth } from "@/lib/auth";
import { getTaskDetailById } from "@/lib/tasks";

export const dynamic = "force-dynamic";

export default async function TaskDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireAuth();
  const { id } = await params;
  const task = await getTaskDetailById(id);

  if (!task) {
    notFound();
  }

  // RBAC check: Employees can only view their own assigned tasks.
  if (session.role !== "ADMIN" && task.assignedToId !== session.id) {
    return (
      <AppShell
        user={session}
        activeNav="my-tasks"
      >
        <div className="rounded-xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-rose-700">Access Denied</h1>
          <p className="mt-2 text-sm text-slate-600">
            You do not have permission to view tasks assigned to another
            employee.
          </p>
          <Link
            href="/employee"
            className="mt-4 inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Back to My Tasks
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      user={session}
      activeNav={session.role === "ADMIN" ? "tasks" : "my-tasks"}
    >
      <TaskDetailsClient
        initialTask={task}
        userRole={session.role}
        initialNowMs={Date.now()}
      />
    </AppShell>
  );
}
