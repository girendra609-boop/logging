import { SAFE_USER_SELECT } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDeadlineDate, isTaskOverdue } from "@/lib/task-utils";
import type {
  Role,
  SafeUser,
  TaskCommentItem,
  TaskDetailItem,
  TaskPriority,
  TaskStatus,
  TaskWithAssignee,
} from "@/types";

export { formatDeadlineDate, isTaskOverdue };

export const VALID_PRIORITIES: readonly TaskPriority[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "URGENT",
];

export const VALID_STATUSES: readonly TaskStatus[] = [
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
];

export type DeadlineFilter = "all" | "overdue" | "today" | "upcoming";

interface TaskQueryRow {
  id: string;
  title: string;
  description: string;
  assignedToId: string;
  deadline: Date;
  priority: string;
  status: string;
  pdfPath: string | null;
  assignedTo: {
    id: string;
    name: string;
    email: string;
    employeeId: string;
    phone: string | null;
    department: string | null;
    role: string;
    isActive: boolean;
  };
  _count?: { comments: number };
}

export function mapTaskRow(row: TaskQueryRow): TaskWithAssignee {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    assignedToId: row.assignedToId,
    deadline: row.deadline.toISOString(),
    priority: row.priority as TaskPriority,
    status: row.status as TaskStatus,
    pdfPath: row.pdfPath,
    assignedTo: {
      ...row.assignedTo,
      role: row.assignedTo.role as Role,
    },
    commentCount: row._count?.comments ?? 0,
  };
}

export async function listAssignableEmployees(): Promise<SafeUser[]> {
  const users = await prisma.user.findMany({
    where: { role: "EMPLOYEE" },
    select: SAFE_USER_SELECT,
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
  });

  return users.map((u) => ({
    ...u,
    role: u.role as Role,
  }));
}

export async function listAdminTasks(options?: {
  employeeId?: string;
  status?: string;
  deadlineFilter?: DeadlineFilter;
  deadlineDate?: string;
}): Promise<TaskWithAssignee[]> {
  const rows = await prisma.task.findMany({
    where: {
      ...(options?.employeeId && options.employeeId !== "ALL"
        ? { assignedToId: options.employeeId }
        : {}),
      ...(options?.status &&
      VALID_STATUSES.includes(options.status as TaskStatus)
        ? { status: options.status }
        : {}),
    },
    include: {
      assignedTo: { select: SAFE_USER_SELECT },
      _count: { select: { comments: true } },
    },
    orderBy: [{ deadline: "asc" }, { createdAt: "desc" }],
  });

  const mapped = rows.map(mapTaskRow);
  const nowMs = Date.now();
  const todayUtc = new Date(nowMs).toISOString().slice(0, 10);
  const sevenDaysLaterMs = nowMs + 7 * 24 * 60 * 60 * 1000;

  return mapped.filter((task) => {
    const deadlineMs = new Date(task.deadline).getTime();

    if (options?.deadlineFilter === "overdue") {
      if (!isTaskOverdue(task.deadline, task.status, nowMs)) return false;
    } else if (options?.deadlineFilter === "today") {
      if (task.deadline.slice(0, 10) !== todayUtc) return false;
    } else if (options?.deadlineFilter === "upcoming") {
      if (
        task.status === "COMPLETED" ||
        deadlineMs < nowMs ||
        deadlineMs > sevenDaysLaterMs
      ) {
        return false;
      }
    }

    if (options?.deadlineDate && /^\d{4}-\d{2}-\d{2}$/.test(options.deadlineDate)) {
      const cutoffMs = new Date(`${options.deadlineDate}T23:59:59.999Z`).getTime();
      if (deadlineMs > cutoffMs) return false;
    }

    return true;
  });
}

export async function listTasksForEmployee(
  userId: string
): Promise<TaskWithAssignee[]> {
  const rows = await prisma.task.findMany({
    where: { assignedToId: userId },
    include: {
      assignedTo: { select: SAFE_USER_SELECT },
      _count: { select: { comments: true } },
    },
    orderBy: [{ deadline: "asc" }, { createdAt: "desc" }],
  });

  return rows.map(mapTaskRow);
}

export async function getTaskDetailById(
  taskId: string
): Promise<TaskDetailItem | null> {
  const row = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      assignedTo: { select: SAFE_USER_SELECT },
      comments: {
        include: {
          author: { select: SAFE_USER_SELECT },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!row) return null;

  const comments: TaskCommentItem[] = row.comments.map((comment) => ({
    id: comment.id,
    taskId: comment.taskId,
    authorId: comment.authorId,
    content: comment.content,
    createdAt: comment.createdAt.toISOString(),
    author: {
      ...comment.author,
      role: comment.author.role as Role,
    },
  }));

  return {
    ...mapTaskRow({
      ...row,
      _count: { comments: comments.length },
    }),
    comments,
  };
}

export function parseDeadlineInput(raw: unknown): Date | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const parsed = new Date(`${trimmed}T23:59:59.999Z`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function validateTaskInput(input: {
  title: unknown;
  description: unknown;
  assignedToId: unknown;
  deadline: unknown;
  priority: unknown;
  status: unknown;
}):
  | {
      valid: true;
      data: {
        title: string;
        description: string;
        assignedToId: string;
        deadline: Date;
        priority: TaskPriority;
        status: TaskStatus;
      };
    }
  | { valid: false; error: string } {
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const description =
    typeof input.description === "string" ? input.description.trim() : "";
  const assignedToId =
    typeof input.assignedToId === "string" ? input.assignedToId.trim() : "";
  const deadline = parseDeadlineInput(input.deadline);

  if (!title) {
    return { valid: false, error: "Task title is required." };
  }
  if (!description) {
    return { valid: false, error: "Task description is required." };
  }
  if (!assignedToId) {
    return { valid: false, error: "Assigned employee is required." };
  }
  if (!deadline) {
    return { valid: false, error: "A valid deadline date is required." };
  }

  const priority =
    typeof input.priority === "string" &&
    VALID_PRIORITIES.includes(input.priority as TaskPriority)
      ? (input.priority as TaskPriority)
      : null;
  if (!priority) {
    return { valid: false, error: "Invalid task priority." };
  }

  const status =
    typeof input.status === "string" &&
    VALID_STATUSES.includes(input.status as TaskStatus)
      ? (input.status as TaskStatus)
      : null;
  if (!status) {
    return { valid: false, error: "Invalid task status." };
  }

  return {
    valid: true,
    data: {
      title,
      description,
      assignedToId,
      deadline,
      priority,
      status,
    },
  };
}
