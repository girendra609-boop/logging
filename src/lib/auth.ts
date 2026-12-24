import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/session";
import type { Role, SessionUser } from "@/types";

/**
 * Prisma select projection that guarantees `passwordHash` is never queried
 * or returned to Admin or Employee views.
 */
export const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  employeeId: true,
  phone: true,
  department: true,
  role: true,
  isActive: true,
} as const;

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, 10);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}

export async function getCurrentSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session) return null;

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        name: true,
        email: true,
        employeeId: true,
        role: true,
        isActive: true,
      },
    });

    if (!dbUser || !dbUser.isActive) {
      return null;
    }

    return {
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      employeeId: dbUser.employeeId,
      role: dbUser.role as Role,
    };
  } catch {
    return null;
  }
}

export async function requireAuth(): Promise<SessionUser> {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requireAdmin(): Promise<SessionUser> {
  const session = await requireAuth();
  if (session.role !== "ADMIN") {
    redirect("/employee");
  }
  return session;
}

export async function requireAuthApi(): Promise<
  | { session: SessionUser; errorStatus?: never; errorMessage?: never }
  | { session?: never; errorStatus: 401; errorMessage: string }
> {
  const session = await getCurrentSession();
  if (!session) {
    return { errorStatus: 401, errorMessage: "Authentication required." };
  }
  return { session };
}

export async function requireAdminApi(): Promise<
  | { session: SessionUser; errorStatus?: never; errorMessage?: never }
  | { session?: never; errorStatus: 401 | 403; errorMessage: string }
> {
  const session = await getCurrentSession();
  if (!session) {
    return { errorStatus: 401, errorMessage: "Authentication required." };
  }
  if (session.role !== "ADMIN") {
    return { errorStatus: 403, errorMessage: "Admin access required." };
  }
  return { session };
}

export async function authenticateUser(
  identifier: string,
  password: string
): Promise<{ user?: SessionUser; error?: string }> {
  const trimmed = identifier.trim();
  if (!trimmed || !password) {
    return { error: "Invalid credentials." };
  }

  const lower = trimmed.toLowerCase();
  const upper = trimmed.toUpperCase();

  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: lower },
        { email: trimmed },
        { employeeId: upper },
        { employeeId: trimmed },
      ],
    },
    select: {
      id: true,
      name: true,
      email: true,
      employeeId: true,
      role: true,
      isActive: true,
      passwordHash: true,
    },
  });

  if (!user) {
    return { error: "Invalid credentials." };
  }

  if (!user.isActive) {
    return { error: "Account is deactivated. Contact your supervisor." };
  }

  const isPasswordValid = await verifyPassword(password, user.passwordHash);
  if (!isPasswordValid) {
    return { error: "Invalid credentials." };
  }

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      employeeId: user.employeeId,
      role: user.role as Role,
    },
  };
}
