import { NextRequest, NextResponse } from "next/server";
import { failure, isSignedIn, missingSettings, signIn, signOut } from "@/lib/posting/session";

export async function GET() {
  return NextResponse.json({ signedIn: await isSignedIn(), missing: missingSettings() });
}

export async function POST(req: NextRequest) {
  const { passphrase } = await req.json().catch(() => ({}));
  if (typeof passphrase !== "string" || !(await signIn(passphrase))) return failure(401, "That's not the passphrase.");
  return NextResponse.json({ signedIn: true });
}

export async function DELETE() {
  await signOut();
  return NextResponse.json({ signedIn: false });
}
