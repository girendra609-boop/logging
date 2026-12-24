import { AppShell } from "@/components/AppShell";
import { TaskManagementClient } from "@/components/TaskManagementClient";
import { requireAdmin } from "@/lib/auth";
import { listAdminTasks, listAssignableEmployees } from "@/lib/tasks";

export const dynamic = "force-dynamic";

export default async function TaskManagementPage() {
  const session = await requireAdmin();
  const [tasks, employees] = await Promise.all([
    listAdminTasks(),
    listAssignableEmployees(),
  ]);

  return (
    <AppShell user={session} activeNav="tasks">
      <TaskManagementClient
        initialTasks={tasks}
        employees={employees}
        initialNowMs={Date.now()}
      />
    </AppShell>
  );
}
