import { NextResponse } from "next/server";
import { requireAdminApi, SAFE_USER_SELECT } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mapTaskRow, validateTaskInput } from "@/lib/tasks";
import { deleteUnusedPdfFile, saveUploadedPdf } from "@/lib/uploads";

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
  let newSavedFilename: string | null = null;

  try {
    const existing = await prisma.task.findUnique({
      where: { id },
      select: { id: true, assignedToId: true, pdfPath: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }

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

    const isChangingAssignee =
      validated.data.assignedToId !== existing.assignedToId;
    if (
      !assignee ||
      assignee.role !== "EMPLOYEE" ||
      (isChangingAssignee && !assignee.isActive)
    ) {
      return NextResponse.json(
        { error: "Please select a valid active employee." },
        { status: 400 }
      );
    }

    const removePdf = formData.get("removePdf") === "true";
    const pdfEntry = formData.get("pdf");
    let nextPdfPath = existing.pdfPath;

    if (pdfEntry instanceof File && pdfEntry.size > 0) {
      const uploadResult = await saveUploadedPdf(pdfEntry);
      if ("error" in uploadResult) {
        return NextResponse.json(
          { error: uploadResult.error },
          { status: 400 }
        );
      }
      newSavedFilename = uploadResult.filename;
      nextPdfPath = newSavedFilename;
    } else if (removePdf) {
      nextPdfPath = null;
    }

    const updated = await prisma.task.update({
      where: { id },
      data: {
        title: validated.data.title,
        description: validated.data.description,
        assignedToId: validated.data.assignedToId,
        deadline: validated.data.deadline,
        priority: validated.data.priority,
        status: validated.data.status,
        pdfPath: nextPdfPath,
      },
      include: {
        assignedTo: { select: SAFE_USER_SELECT },
        _count: { select: { comments: true } },
      },
    });

    if (existing.pdfPath && existing.pdfPath !== nextPdfPath) {
      await deleteUnusedPdfFile(existing.pdfPath, id);
    }

    return NextResponse.json({ task: mapTaskRow(updated) });
  } catch {
    if (newSavedFilename) {
      await deleteUnusedPdfFile(newSavedFilename, id);
    }
    return NextResponse.json(
      { error: "Unable to update task." },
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

  const existing = await prisma.task.findUnique({
    where: { id },
    select: { id: true, pdfPath: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }

  await prisma.task.delete({ where: { id } });
  await deleteUnusedPdfFile(existing.pdfPath, id);

  return NextResponse.json({ ok: true });
}
