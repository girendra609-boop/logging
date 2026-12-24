import { NextResponse } from "next/server";
import { requireAdminApi, SAFE_USER_SELECT } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  listAdminTasks,
  mapTaskRow,
  validateTaskInput,
  type DeadlineFilter,
} from "@/lib/tasks";
import { deleteUnusedPdfFile, saveUploadedPdf } from "@/lib/uploads";

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.session) {
    return NextResponse.json(
      { error: auth.errorMessage },
      { status: auth.errorStatus }
    );
  }

  const { searchParams } = new URL(request.url);
  const employeeId = searchParams.get("employeeId") ?? "ALL";
  const status = searchParams.get("status") ?? "ALL";
  const rawDeadlineFilter = searchParams.get("deadlineFilter");
  const deadlineFilter: DeadlineFilter =
    rawDeadlineFilter === "overdue" ||
    rawDeadlineFilter === "today" ||
    rawDeadlineFilter === "upcoming"
      ? rawDeadlineFilter
      : "all";
  const deadlineDate = searchParams.get("deadlineDate") ?? "";

  const tasks = await listAdminTasks({
    employeeId,
    status,
    deadlineFilter,
    deadlineDate,
  });

  return NextResponse.json({ tasks });
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.session) {
    return NextResponse.json(
      { error: auth.errorMessage },
      { status: auth.errorStatus }
    );
  }

  let savedFilename: string | null = null;

  try {
    const formData = await request.formData();

    const validated = validateTaskInput({
      title: formData.get("title"),
      description: formData.get("description"),
      assignedToId: formData.get("assignedToId"),
      deadline: formData.get("deadline"),
      priority: formData.get("priority"),
      status: formData.get("status"),
    });

    if (!validated.valid) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const assignee = await prisma.user.findUnique({
      where: { id: validated.data.assignedToId },
      select: { id: true, role: true, isActive: true },
    });

    if (!assignee || assignee.role !== "EMPLOYEE" || !assignee.isActive) {
      return NextResponse.json(
        { error: "Please assign the task to an active employee." },
        { status: 400 }
      );
    }

    const pdfEntry = formData.get("pdf");
    if (pdfEntry instanceof File && pdfEntry.size > 0) {
      const uploadResult = await saveUploadedPdf(pdfEntry);
      if ("error" in uploadResult) {
        return NextResponse.json(
          { error: uploadResult.error },
          { status: 400 }
        );
      }
      savedFilename = uploadResult.filename;
    }

    const created = await prisma.task.create({
      data: {
        title: validated.data.title,
        description: validated.data.description,
        assignedToId: validated.data.assignedToId,
        deadline: validated.data.deadline,
        priority: validated.data.priority,
        status: validated.data.status,
        pdfPath: savedFilename,
      },
      include: {
        assignedTo: { select: SAFE_USER_SELECT },
        _count: { select: { comments: true } },
      },
    });

    return NextResponse.json(
      { task: mapTaskRow(created) },
      { status: 201 }
    );
  } catch {
    if (savedFilename) {
      await deleteUnusedPdfFile(savedFilename);
    }
    return NextResponse.json(
      { error: "Unable to create task." },
      { status: 400 }
    );
  }
}
