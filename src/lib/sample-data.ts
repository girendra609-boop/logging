import type { SafeUser, TaskItem, TaskWithAssignee } from "@/types";

export const SAMPLE_USERS: SafeUser[] = [
  {
    id: "usr-admin-001",
    name: "Jordan Vance",
    email: "admin@company.com",
    employeeId: "EMP-001",
    role: "ADMIN",
    isActive: true,
  },
  {
    id: "usr-emp-101",
    name: "Alex Rivera",
    email: "alex.rivera@company.com",
    employeeId: "EMP-101",
    role: "EMPLOYEE",
    isActive: true,
  },
  {
    id: "usr-emp-102",
    name: "Priya Nair",
    email: "priya.nair@company.com",
    employeeId: "EMP-102",
    role: "EMPLOYEE",
    isActive: true,
  },
  {
    id: "usr-emp-103",
    name: "Marcus Chen",
    email: "marcus.chen@company.com",
    employeeId: "EMP-103",
    role: "EMPLOYEE",
    isActive: false,
  },
];

export const SAMPLE_TASKS: TaskItem[] = [
  {
    id: "tsk-001",
    title: "Q4 Inventory Reconciliation Report",
    description:
      "Audit warehouse stock sheets against ERP ledger balances and flag discrepancies over 2%.",
    assignedToId: "usr-emp-101",
    deadline: "2026-12-12T17:00:00Z",
    priority: "HIGH",
    status: "IN_PROGRESS",
    pdfPath: "q4-inventory-guidelines.pdf",
  },
  {
    id: "tsk-002",
    title: "Client Onboarding Checklist Update",
    description:
      "Review attached compliance PDF and update standard onboarding SOP milestones for Q1 accounts.",
    assignedToId: "usr-emp-101",
    deadline: "2026-12-18T17:00:00Z",
    priority: "MEDIUM",
    status: "PENDING",
    pdfPath: "onboarding-sop-v3.pdf",
  },
  {
    id: "tsk-003",
    title: "Vendor Security Questionnaire Review",
    description:
      "Complete vendor risk scoring matrix using the attached security specification PDF.",
    assignedToId: "usr-emp-102",
    deadline: "2026-12-10T17:00:00Z",
    priority: "URGENT",
    status: "PENDING",
    pdfPath: "vendor-security-spec.pdf",
  },
  {
    id: "tsk-004",
    title: "Monthly Payroll Export Verification",
    description:
      "Cross-check approved overtime logs before final payroll submission.",
    assignedToId: "usr-emp-102",
    deadline: "2026-12-06T17:00:00Z",
    priority: "LOW",
    status: "COMPLETED",
    pdfPath: null,
  },
];

const userMap = new Map(SAMPLE_USERS.map((user) => [user.id, user]));

export function getSampleTasksWithAssignees(): TaskWithAssignee[] {
  return SAMPLE_TASKS.flatMap((task) => {
    const assignedTo = userMap.get(task.assignedToId);
    return assignedTo ? [{ ...task, assignedTo }] : [];
  });
}

export function getSampleTasksForEmployee(userId: string): TaskWithAssignee[] {
  return getSampleTasksWithAssignees().filter(
    (task) => task.assignedToId === userId
  );
}

export function getSampleTaskById(taskId: string): TaskWithAssignee | null {
  return (
    getSampleTasksWithAssignees().find((task) => task.id === taskId) ?? null
  );
}
