import { NextResponse } from "next/server";
import {
  hashPassword,
  requireAdminApi,
  SAFE_USER_SELECT,
} from "@/lib/auth";
import {
  findEmployeeConflict,
  getPrismaConflictMessage,
  listEmployees,
  listPendingResetRequests,
  mapEmployeeRow,
  validateEmployeeFields,
  validatePassword,
  type EmployeeStatusFilter,
} from "@/lib/employees";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.session) {
    return NextResponse.json(
      { error: auth.errorMessage },
      { status: auth.errorStatus }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawStatus = searchParams.get("status");
  const status: EmployeeStatusFilter =
    rawStatus === "inactive" || rawStatus === "all" ? rawStatus : "active";
  const query = searchParams.get("q") ?? "";

  const [result, resetRequests] = await Promise.all([
    listEmployees({ status, query }),
    listPendingResetRequests(),
  ]);
  return NextResponse.json({ ...result, resetRequests });
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.session) {
    return NextResponse.json(
      { error: auth.errorMessage },
      { status: auth.errorStatus }
    );
  }

  try {
    const body = (await request.json()) as {
      name?: unknown;
      employeeId?: unknown;
      email?: unknown;
      phone?: unknown;
      department?: unknown;
      password?: unknown;
    };

    const validated = validateEmployeeFields(body);
    if (!validated.valid) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const passwordError = validatePassword(body.password);
    if (passwordError) {
      return NextResponse.json({ error: passwordError }, { status: 400 });
    }

    const conflict = await findEmployeeConflict({
      email: validated.data.email,
      employeeId: validated.data.employeeId,
    });
    if (conflict) {
      return NextResponse.json({ error: conflict }, { status: 409 });
    }

    const passwordHash = await hashPassword(body.password as string);

    const created = await prisma.user.create({
      data: {
        name: validated.data.name,
        employeeId: validated.data.employeeId,
        email: validated.data.email,
        phone: validated.data.phone,
        department: validated.data.department,
        passwordHash,
        role: "EMPLOYEE",
        isActive: true,
      },
      select: {
        ...SAFE_USER_SELECT,
        createdAt: true,
        _count: { select: { tasks: true } },
      },
    });

    return NextResponse.json(
      { employee: mapEmployeeRow(created) },
      { status: 201 }
    );
  } catch (error) {
    const conflictMessage = getPrismaConflictMessage(error);
    if (conflictMessage) {
      return NextResponse.json({ error: conflictMessage }, { status: 409 });
    }
    return NextResponse.json(
      { error: "Unable to create employee." },
      { status: 400 }
    );
  }
}
