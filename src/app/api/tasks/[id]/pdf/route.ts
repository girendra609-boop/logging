import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import { requireAuthApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveSafeUploadPath } from "@/lib/uploads";

export async function GET(
  _request: Request,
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
    select: {
      id: true,
      assignedToId: true,
      pdfPath: true,
    },
  });

  if (!task) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }

  if (
    auth.session.role !== "ADMIN" &&
    task.assignedToId !== auth.session.id
  ) {
    return NextResponse.json(
      { error: "You do not have permission to access another employee's PDF." },
      { status: 403 }
    );
  }

  if (!task.pdfPath) {
    return NextResponse.json(
      { error: "No PDF attached to this task." },
      { status: 404 }
    );
  }

  const filePath = resolveSafeUploadPath(task.pdfPath);
  if (!filePath) {
    return NextResponse.json(
      { error: "Invalid PDF attachment path." },
      { status: 400 }
    );
  }

  try {
    const fileBuffer = await fs.readFile(filePath);
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${task.pdfPath}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      return NextResponse.json(
        { error: "PDF file was not found on server." },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { error: "Unable to read PDF file." },
      { status: 500 }
    );
  }
}
