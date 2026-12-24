import { NextResponse } from "next/server";
import { requireAuthApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { VALID_STATUSES } from "@/lib/tasks";
import type { TaskStatus } from "@/types";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthApi();
  if (!auth.session) {
    return NextResponse.json(
      { error: auth.errorMessage },
      { status: auth.errorStatus }
    );
  }

  const { id } = await context.params;

  const task = await prisma.task.findUnique({
    where: { id },
    select: { id: true, assignedToId: true, status: true },
  });

  if (!task) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }

  if (
    auth.session.role !== "ADMIN" &&
    task.assignedToId !== auth.session.id
  ) {
    return NextResponse.json(
      { error: "You do not have permission to update another employee's task." },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as { status?: unknown };
    const nextStatus =
      typeof body.status === "string" &&
      VALID_STATUSES.includes(body.status as TaskStatus)
        ? (body.status as TaskStatus)
        : null;

    if (!nextStatus) {
      return NextResponse.json(
        { error: "Invalid task status." },
        { status: 400 }
      );
    }

    if (
      auth.session.role === "EMPLOYEE" &&
      nextStatus !== "IN_PROGRESS" &&
      nextStatus !== "COMPLETED"
    ) {
      return NextResponse.json(
        { error: "Employees can update task status to In Progress or Completed." },
        { status: 400 }
      );
    }

    const updated = await prisma.task.update({
      where: { id },
      data: { status: nextStatus },
      select: { id: true, status: true },
    });

    return NextResponse.json({ task: updated });
  } catch {
    return NextResponse.json(
      { error: "Unable to update task status." },
      { status: 400 }
    );
  }
}
