import type { Request, Response } from "express";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";

import { getOwnFranchise, MflError, signInToMfl } from "@/server/mfl/client";
import { getSeason, getSeasonYear } from "@/server/season";

const COOKIE = "session";
const LIFETIME = 30 * 24 * 60 * 60 * 1000;
const MAX_FAILURES = 5;
const LOCKOUT = 60_000;
/** MFL's id for a commissioner who has no team */
const COMMISSIONER_ONLY = "0000";

const payloadSchema = z.object({
  id: z.string(),
  franchiseId: z.string(),
  expiresAt: z.number(),
});

export type Session = {
  /** `null` for a commissioner who has no team */
  teamId: string | null;
  isCommissioner: boolean;
  /**
   * The commissioner's MFL cookie, for the export. Only in memory, so it is
   * gone after a restart, while the session itself goes on.
   */
  mflCookie: string | null;
};

type Holder = {
  secret: string;
  mflCookies: Map<string, string>;
  failures: Map<string, { count: number; lockedUntil: number }>;
};

// On `globalThis` so an edit in development doesn't sign everyone out
const holder = globalThis as typeof globalThis & { sessionHolder?: Holder };
const store = (holder.sessionHolder ??= {
  secret: process.env.SESSION_SECRET ?? randomBytes(32).toString("hex"),
  mflCookies: new Map(),
  failures: new Map(),
});

/** Teams that run free agency: Storm Dynasty and Power, unless set otherwise. */
const isCommissioner = (franchiseId: string) =>
  franchiseId === COMMISSIONER_ONLY ||
  (process.env.COMMISSIONER_FRANCHISE_IDS ?? "0006,0009")
    .split(",")
    .some((id) => id.trim() === franchiseId);

const sign = (value: string) =>
  createHmac("sha256", store.secret).update(value).digest("base64url");

function readCookie(request: Request) {
  const value = request.headers.cookie
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);
  const [payload, signature] = value?.split(".") ?? [];
  if (!payload || !signature) return null;

  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return null;
  }
  const data = payloadSchema.parse(
    JSON.parse(Buffer.from(payload, "base64url").toString()),
  );

  return data.expiresAt > Date.now() ? data : null;
}

export function getSession(request: Request): Session | null {
  const data = readCookie(request);
  if (!data) return null;

  return {
    teamId: data.franchiseId === COMMISSIONER_ONLY ? null : data.franchiseId,
    isCommissioner: isCommissioner(data.franchiseId),
    mflCookie: store.mflCookies.get(data.id) ?? null,
  };
}

/**
 * Sign in with an MFL account, which decides the team.
 *
 * The password goes to MFL and nowhere else: it isn't saved or logged.
 *
 * @throws {MflError} When MFL refuses, or the account isn't in the league.
 */
export async function signIn(
  response: Response,
  username: string,
  password: string,
) {
  const key = username.toLowerCase();
  const failures = store.failures.get(key) ?? { count: 0, lockedUntil: 0 };
  if (failures.lockedUntil > Date.now()) {
    throw new MflError("Too many tries. Wait a minute");
  }

  let mflCookie: string;
  try {
    mflCookie = await signInToMfl(getSeasonYear(), username, password);
  } catch (error) {
    const count = failures.count + 1;
    const isLocked = count >= MAX_FAILURES;
    store.failures.set(key, {
      count: isLocked ? 0 : count,
      lockedUntil: isLocked ? Date.now() + LOCKOUT : 0,
    });
    throw error;
  }
  store.failures.delete(key);

  const season = await getSeason();
  const franchiseId = await getOwnFranchise(getSeasonYear(), mflCookie);
  if (
    !franchiseId ||
    (franchiseId !== COMMISSIONER_ONLY &&
      !season.franchises.some(({ id }) => id === franchiseId))
  ) {
    throw new MflError("That MFL account doesn't have a team in this league");
  }

  const id = randomBytes(16).toString("hex");
  if (isCommissioner(franchiseId)) store.mflCookies.set(id, mflCookie);
  const payload = Buffer.from(
    JSON.stringify({ id, franchiseId, expiresAt: Date.now() + LIFETIME }),
  ).toString("base64url");
  response.cookie(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    maxAge: LIFETIME,
    path: "/",
  });
}

export function signOut(request: Request, response: Response) {
  const data = readCookie(request);
  if (data) store.mflCookies.delete(data.id);
  response.clearCookie(COOKIE, { path: "/" });
}
