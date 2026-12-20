import { NextResponse } from "next/server";
import { z } from "zod";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";
import { getOrCreateActiveSession, resolveRoleFromPin } from "@/lib/session";

const loginSchema = z.object({
  pin: z.string().trim().min(1, "PIN is required").max(32),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Please enter a valid PIN." }, { status: 400 });
    }

    const session = await getOrCreateActiveSession();
    const role = resolveRoleFromPin(session, parsed.data.pin);
    if (!role) {
      return NextResponse.json({ error: "Incorrect PIN." }, { status: 401 });
    }

    const token = signSessionToken(role, session.id);
    const response = NextResponse.json({
      role,
      sessionTitle: session.title,
      playerAName: session.player_a_name,
      playerBName: session.player_b_name,
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Login failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
