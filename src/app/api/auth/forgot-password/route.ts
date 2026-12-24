import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const GENERIC_SUCCESS_MESSAGE =
  "If an active account matches that Work Email or Employee ID, a password reset request has been sent to your Admin supervisor.";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      identifier?: unknown;
      note?: unknown;
    };

    const rawIdentifier =
      typeof body.identifier === "string" ? body.identifier.trim() : "";
    if (!rawIdentifier) {
      return NextResponse.json(
        { error: "Please enter your Work Email or Employee ID." },
        { status: 400 }
      );
    }

    const rawNote =
      typeof body.note === "string" ? body.note.trim().slice(0, 250) : "";

    const lower = rawIdentifier.toLowerCase();
    const upper = rawIdentifier.toUpperCase();

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: lower },
          { email: rawIdentifier },
          { employeeId: upper },
          { employeeId: rawIdentifier },
        ],
      },
      select: { id: true, isActive: true },
    });

    if (user && user.isActive) {
      const existingPending = await prisma.passwordResetRequest.findFirst({
        where: { userId: user.id, status: "PENDING" },
        select: { id: true },
      });

      if (existingPending) {
        await prisma.passwordResetRequest.update({
          where: { id: existingPending.id },
          data: { note: rawNote || null },
        });
      } else {
        await prisma.passwordResetRequest.create({
          data: {
            userId: user.id,
            status: "PENDING",
            note: rawNote || null,
          },
        });
      }
    }

    return NextResponse.json({ message: GENERIC_SUCCESS_MESSAGE });
  } catch {
    return NextResponse.json(
      { error: "Unable to submit password reset request." },
      { status: 400 }
    );
  }
}
