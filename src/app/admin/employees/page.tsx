import { AppShell } from "@/components/AppShell";
import { EmployeeManagementClient } from "@/components/EmployeeManagementClient";
import { requireAdmin } from "@/lib/auth";
import { listEmployees, listPendingResetRequests } from "@/lib/employees";

export const dynamic = "force-dynamic";

export default async function EmployeeManagementPage() {
  const session = await requireAdmin();
  const [initialData, initialResetRequests] = await Promise.all([
    listEmployees({ status: "active" }),
    listPendingResetRequests(),
  ]);

  return (
    <AppShell user={session} activeNav="employees">
      <EmployeeManagementClient
        initialEmployees={initialData.employees}
        initialCounts={initialData.counts}
        initialResetRequests={initialResetRequests}
      />
    </AppShell>
  );
}
