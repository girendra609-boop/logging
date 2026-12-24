import { NextResponse } from "next/server";
import { requireAdminApi, SAFE_USER_SELECT } from "@/lib/auth";
import {
  findEmployeeConflict,
  getPrismaConflictMessage,
  mapEmployeeRow,
  validateEmployeeFields,
} from "@/lib/employees";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (!auth.session) {
    return NextResponse.json(
      { error: auth.errorMessage },
      { status: auth.errorStatus }
    );
  }

  const { id } = await context.params;

  try {
    const existing = await prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true },
    });

    if (!existing || existing.role !== "EMPLOYEE") {
      return NextResponse.json(
        { error: "Employee not found." },
        { status: 404 }
      );
    }

    const body = (await request.json()) as {
      name?: unknown;
      employeeId?: unknown;
      email?: unknown;
      phone?: unknown;
      department?: unknown;
      isActive?: unknown;
    };

    // Support status-only toggle (deactivate / activate) cleanly.
    const isStatusOnlyUpdate =
      typeof body.isActive === "boolean" &&
      body.name === undefined &&
      body.employeeId === undefined &&
      body.email === undefined &&
      body.phone === undefined &&
      body.department === undefined;

    if (isStatusOnlyUpdate) {
      const updated = await prisma.user.update({
        where: { id },
        data: { isActive: body.isActive as boolean },
        select: {
          ...SAFE_USER_SELECT,
          createdAt: true,
          _count: { select: { tasks: true } },
        },
      });
      return NextResponse.json({ employee: mapEmployeeRow(updated) });
    }

    const validated = validateEmployeeFields(body);
    if (!validated.valid) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const conflict = await findEmployeeConflict({
      email: validated.data.email,
      employeeId: validated.data.employeeId,
      excludeUserId: id,
    });
    if (conflict) {
      return NextResponse.json({ error: conflict }, { status: 409 });
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        name: validated.data.name,
        employeeId: validated.data.employeeId,
        email: validated.data.email,
        phone: validated.data.phone,
        department: validated.data.department,
        ...(typeof body.isActive === "boolean"
          ? { isActive: body.isActive }
          : {}),
      },
      select: {
        ...SAFE_USER_SELECT,
        createdAt: true,
        _count: { select: { tasks: true } },
      },
    });

    return NextResponse.json({ employee: mapEmployeeRow(updated) });
  } catch (error) {
    const conflictMessage = getPrismaConflictMessage(error);
    if (conflictMessage) {
      return NextResponse.json({ error: conflictMessage }, { status: 409 });
    }
    return NextResponse.json(
      { error: "Unable to update employee." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi();
  if (!auth.session) {
    return NextResponse.json(
      { error: auth.errorMessage },
      { status: auth.errorStatus }
    );
  }

  const { id } = await context.params;

  const existing = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true },
  });

  if (!existing || existing.role !== "EMPLOYEE") {
    return NextResponse.json({ error: "Employee not found." }, { status: 404 });
  }

  await prisma.user.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
