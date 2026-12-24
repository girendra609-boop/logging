import { NextResponse } from "next/server";
import { requireAuthApi, SAFE_USER_SELECT } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Role, TaskCommentItem } from "@/types";

const MAX_COMMENT_LENGTH = 500;

export async function POST(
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
    select: { id: true, assignedToId: true },
  });

  if (!task) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }

  if (
    auth.session.role !== "ADMIN" &&
    task.assignedToId !== auth.session.id
  ) {
    return NextResponse.json(
      { error: "You do not have permission to comment on another employee's task." },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as { content?: unknown };
    const content =
      typeof body.content === "string" ? body.content.trim() : "";

    if (!content) {
      return NextResponse.json(
        { error: "Work update comment cannot be empty." },
        { status: 400 }
      );
    }

    if (content.length > MAX_COMMENT_LENGTH) {
      return NextResponse.json(
        { error: `Comment must be ${MAX_COMMENT_LENGTH} characters or fewer.` },
        { status: 400 }
      );
    }

    const created = await prisma.taskComment.create({
      data: {
        taskId: id,
        authorId: auth.session.id,
        content,
      },
      include: {
        author: { select: SAFE_USER_SELECT },
      },
    });

    const comment: TaskCommentItem = {
      id: created.id,
      taskId: created.taskId,
      authorId: created.authorId,
      content: created.content,
      createdAt: created.createdAt.toISOString(),
      author: {
        ...created.author,
        role: created.author.role as Role,
      },
    };

    return NextResponse.json({ comment }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Unable to post work update." },
      { status: 400 }
    );
  }
}
