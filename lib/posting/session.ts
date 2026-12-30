import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

/**
 * Sign-in for /posting: one passphrase, kept in POSTING_PASSPHRASE.
 * The cookie holds an expiry date signed with the passphrase, so changing the
 * passphrase signs every device out.
 */
const COOKIE = "posting";
const DAYS = 180;
const MIN_LENGTH = 16; // there's no lockout, so a short one could be guessed

const digest = (text: string) => createHash("sha256").update(text).digest();
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));
const sign = (expires: string, passphrase: string) => createHmac("sha256", passphrase).update(`posting:${expires}`).digest("hex");

function passphrase() {
  const value = process.env.POSTING_PASSPHRASE?.trim() ?? "";
  return value.length >= MIN_LENGTH ? value : null;
}

/** What still has to be set up before posting can work */
export function missingSettings(): string[] {
  const missing = [];
  if (!passphrase()) missing.push(`POSTING_PASSPHRASE (at least ${MIN_LENGTH} characters)`);
  if (!process.env.GITHUB_TOKEN) missing.push("GITHUB_TOKEN");
  return missing;
}

export async function isSignedIn(): Promise<boolean> {
  const secret = passphrase();
  const [expires, signature] = (await cookies()).get(COOKIE)?.value.split(".") ?? [];
  if (!secret || !expires || !signature) return false;
  return same(signature, sign(expires, secret)) && Number(expires) > Date.now();
}

export async function signIn(attempt: string): Promise<boolean> {
  const secret = passphrase();
  if (!secret || !same(attempt.trim(), secret)) {
    await new Promise((resolve) => setTimeout(resolve, 1000)); // slows guessing
    return false;
  }
  const expires = String(Date.now() + DAYS * 86_400_000);
  (await cookies()).set(COOKIE, `${expires}.${sign(expires, secret)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/posting",
    maxAge: DAYS * 86_400,
  });
  return true;
}

export async function signOut() {
  (await cookies()).delete({ name: COOKIE, path: "/api/posting" });
}

export const failure = (status: number, error: string) => NextResponse.json({ error }, { status });
export const notSignedIn = () => failure(401, "You're signed out. Sign in again; your post is still here.");
