import { Prisma } from "@prisma/client";
import { SAFE_USER_SELECT } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type {
  EmployeeListItem,
  PasswordResetRequestItem,
  Role,
} from "@/types";

export type EmployeeStatusFilter = "active" | "inactive" | "all";

interface EmployeeQueryRow {
  id: string;
  name: string;
  email: string;
  employeeId: string;
  phone: string | null;
  department: string | null;
  role: string;
  isActive: boolean;
  createdAt: Date;
  _count: { tasks: number };
}

export function mapEmployeeRow(row: EmployeeQueryRow): EmployeeListItem {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    employeeId: row.employeeId,
    phone: row.phone,
    department: row.department,
    role: row.role as Role,
    isActive: row.isActive,
    taskCount: row._count.tasks,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listEmployees(options?: {
  status?: EmployeeStatusFilter;
  query?: string;
}): Promise<{
  employees: EmployeeListItem[];
  counts: { active: number; inactive: number; all: number };
}> {
  const status = options?.status ?? "active";
  const normalizedQuery = options?.query?.trim().toLowerCase() ?? "";

  const allEmployees = await prisma.user.findMany({
    where: { role: "EMPLOYEE" },
    select: {
      ...SAFE_USER_SELECT,
      createdAt: true,
      _count: { select: { tasks: true } },
    },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
  });

  const active = allEmployees.filter((emp) => emp.isActive).length;
  const inactive = allEmployees.length - active;

  const statusFiltered = allEmployees.filter((emp) => {
    if (status === "active") return emp.isActive;
    if (status === "inactive") return !emp.isActive;
    return true;
  });

  const searchFiltered = normalizedQuery
    ? statusFiltered.filter(
        (emp) =>
          emp.name.toLowerCase().includes(normalizedQuery) ||
          emp.employeeId.toLowerCase().includes(normalizedQuery)
      )
    : statusFiltered;

  return {
    employees: searchFiltered.map(mapEmployeeRow),
    counts: {
      active,
      inactive,
      all: allEmployees.length,
    },
  };
}

export async function listPendingResetRequests(): Promise<
  PasswordResetRequestItem[]
> {
  const rows = await prisma.passwordResetRequest.findMany({
    where: {
      status: "PENDING",
      user: { role: "EMPLOYEE", isActive: true },
    },
    include: {
      user: { select: SAFE_USER_SELECT },
    },
    orderBy: { createdAt: "desc" },
  });

  return rows.map((row) => ({
    id: row.id,
    userId: row.userId,
    note: row.note,
    createdAt: row.createdAt.toISOString(),
    user: {
      ...row.user,
      role: row.user.role as Role,
    },
  }));
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeEmployeeId(employeeId: string): string {
  return employeeId.trim().toUpperCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validateEmployeeFields(input: {
  name?: unknown;
  employeeId?: unknown;
  email?: unknown;
  phone?: unknown;
  department?: unknown;
}):
  | {
      valid: true;
      data: {
        name: string;
        employeeId: string;
        email: string;
        phone: string;
        department: string;
      };
    }
  | { valid: false; error: string } {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const rawEmployeeId =
    typeof input.employeeId === "string" ? input.employeeId : "";
  const rawEmail = typeof input.email === "string" ? input.email : "";
  const phone = typeof input.phone === "string" ? input.phone.trim() : "";
  const department =
    typeof input.department === "string" ? input.department.trim() : "";

  if (!name) {
    return { valid: false, error: "Full name is required." };
  }

  const employeeId = normalizeEmployeeId(rawEmployeeId);
  if (!employeeId) {
    return { valid: false, error: "Employee ID is required." };
  }

  const email = normalizeEmail(rawEmail);
  if (!email || !isValidEmail(email)) {
    return { valid: false, error: "A valid work email is required." };
  }

  if (!phone) {
    return { valid: false, error: "Phone number is required." };
  }

  if (!department) {
    return { valid: false, error: "Department is required." };
  }

  return {
    valid: true,
    data: { name, employeeId, email, phone, department },
  };
}

export function validatePassword(password: unknown): string | null {
  if (typeof password !== "string" || password.length < 6) {
    return "Password must be at least 6 characters long.";
  }
  return null;
}

export async function findEmployeeConflict(params: {
  email: string;
  employeeId: string;
  excludeUserId?: string;
}): Promise<string | null> {
  const existing = await prisma.user.findMany({
    where: params.excludeUserId ? { id: { not: params.excludeUserId } } : undefined,
    select: { email: true, employeeId: true },
  });

  const emailTaken = existing.some(
    (u) => u.email.toLowerCase() === params.email.toLowerCase()
  );
  if (emailTaken) {
    return "An account with this email already exists.";
  }

  const idTaken = existing.some(
    (u) => u.employeeId.toUpperCase() === params.employeeId.toUpperCase()
  );
  if (idTaken) {
    return "An account with this Employee ID already exists.";
  }

  return null;
}

export function getPrismaConflictMessage(error: unknown): string | null {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    const target = Array.isArray(error.meta?.target)
      ? error.meta.target.join(",")
      : String(error.meta?.target ?? "");
    if (target.includes("email")) {
      return "An account with this email already exists.";
    }
    if (target.includes("employeeId")) {
      return "An account with this Employee ID already exists.";
    }
    return "Employee ID and email must be unique.";
  }
  return null;
}
