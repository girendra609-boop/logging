import { NextResponse } from "next/server";
import { hashPassword, requireAdminApi } from "@/lib/auth";
import { validatePassword } from "@/lib/employees";
import { prisma } from "@/lib/prisma";

export async function POST(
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

    const body = (await request.json()) as { password?: unknown };
    const passwordError = validatePassword(body.password);
    if (passwordError) {
      return NextResponse.json({ error: passwordError }, { status: 400 });
    }

    const passwordHash = await hashPassword(body.password as string);

    await prisma.$transaction([
      prisma.user.update({
        where: { id },
        data: { passwordHash },
      }),
      prisma.passwordResetRequest.updateMany({
        where: { userId: id, status: "PENDING" },
        data: { status: "RESOLVED", resolvedAt: new Date() },
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to reset password." },
      { status: 400 }
    );
  }
}
