import { NextResponse } from "next/server";
import { hashPassword, requireAuthApi, verifyPassword } from "@/lib/auth";
import { validatePassword } from "@/lib/employees";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const auth = await requireAuthApi();
  if (!auth.session) {
    return NextResponse.json(
      { error: auth.errorMessage },
      { status: auth.errorStatus }
    );
  }

  try {
    const body = (await request.json()) as {
      currentPassword?: unknown;
      newPassword?: unknown;
    };

    if (typeof body.currentPassword !== "string" || !body.currentPassword) {
      return NextResponse.json(
        { error: "Current password is required." },
        { status: 400 }
      );
    }

    const newPasswordError = validatePassword(body.newPassword);
    if (newPasswordError) {
      return NextResponse.json({ error: newPasswordError }, { status: 400 });
    }

    const newPassword = body.newPassword as string;
    if (newPassword === body.currentPassword) {
      return NextResponse.json(
        { error: "New password must be different from your current password." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: auth.session.id },
      select: { id: true, passwordHash: true, isActive: true },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "Account not found or inactive." },
        { status: 401 }
      );
    }

    const matchesCurrent = await verifyPassword(
      body.currentPassword,
      user.passwordHash
    );
    if (!matchesCurrent) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    return NextResponse.json({
      ok: true,
      message: "Your password has been updated.",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to update password." },
      { status: 400 }
    );
  }
}
