import { NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/session";

export async function POST(request: Request) {
  let body: { identifier?: string; password?: string };

  try {
    body = (await request.json()) as {
      identifier?: string;
      password?: string;
    };
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const identifier = body.identifier?.trim();
  const password = body.password;

  if (!identifier || !password) {
    return NextResponse.json(
      { error: "Email/Employee ID and password are required." },
      { status: 400 }
    );
  }

  try {
    const result = await authenticateUser(identifier, password);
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
  } catch (err) {
    console.error("LOGIN ERROR:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
