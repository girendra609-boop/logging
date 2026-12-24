export type Role = "ADMIN" | "EMPLOYEE";

export type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type TaskStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED";

/**
 * Public user projection that intentionally excludes `passwordHash`.
 * Admin views and API responses must only ever receive `SafeUser`.
 */
export interface SafeUser {
  id: string;
  name: string;
  email: string;
  employeeId: string;
  phone?: string | null;
  department?: string | null;
  role: Role;
  isActive: boolean;
}

export interface EmployeeListItem extends SafeUser {
  taskCount: number;
  createdAt?: string;
}

export interface PasswordResetRequestItem {
  id: string;
  userId: string;
  note: string | null;
  createdAt: string;
  user: SafeUser;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  assignedToId: string;
  deadline: string;
  priority: TaskPriority;
  status: TaskStatus;
  pdfPath: string | null;
}

export interface TaskWithAssignee extends TaskItem {
  assignedTo: SafeUser;
  commentCount?: number;
}

export interface TaskCommentItem {
  id: string;
  taskId: string;
  authorId: string;
  content: string;
  createdAt: string;
  author: SafeUser;
}

export interface TaskDetailItem extends TaskWithAssignee {
  comments: TaskCommentItem[];
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  employeeId: string;
  role: Role;
}
