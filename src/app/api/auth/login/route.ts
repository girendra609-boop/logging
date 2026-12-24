import { NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/session";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      identifier?: string;
      password?: string;
    };

    if (!body.identifier || !body.password) {
      return NextResponse.json(
        { error: "Email/Employee ID and password are required." },
        { status: 400 }
      );
    }

    const result = await authenticateUser(body.identifier, body.password);
    if (!result.user) {
      return NextResponse.json(
        { error: result.error ?? "Invalid credentials." },
        { status: 401 }
      );
    }

    const token = await createSessionToken(result.user);
    const redirectTo = result.user.role === "ADMIN" ? "/admin" : "/employee";

    const response = NextResponse.json({
      user: result.user,
      redirectTo,
    });

    const isHttps =
      request.headers.get("x-forwarded-proto") === "https" ||
      request.url.startsWith("https://");

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: isHttps,
      maxAge: 60 * 60 * 8,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }
}
