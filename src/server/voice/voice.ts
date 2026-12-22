import { fork } from "node:child_process";
import path from "node:path";

import type { Announcement } from "@/shared/announcement";

/** How long to wait before trying again after it failed */
const RETRY_AFTER = 60_000;
/** Enough for a slow server, and downloading the model the first time */
const TIME_LIMIT = 5 * 60_000;

type Voice = {
  /** What was said so far, by line */
  sounds: Map<string, string>;
  isSpeaking: boolean;
  failedAt: number;
};

// Kept on `globalThis`, as the dev server evaluates this module again
const holder = globalThis as typeof globalThis & { revealVoice?: Voice };
const voice = (holder.revealVoice ??= {
  sounds: new Map(),
  isSpeaking: false,
  failedAt: -Infinity,
});

const SUFFIXES: Record<string, string> = {
  jr: "Junior",
  sr: "Senior",
  ii: "the second",
  iii: "the third",
  iv: "the fourth",
  v: "the fifth",
};

/** A name as it is said: the voice reads "III" as "Roman three". */
export const getSpokenName = (name: string) =>
  name
    .replace(/\bSt\. /g, "Saint ")
    .replace(
      / (jr|sr|ii|iii|iv|v)\.?$/i,
      (_, suffix: string) => ` ${SUFFIXES[suffix.toLowerCase()]}`,
    );

const getLines = (names: string[]) =>
  names.map((name, index) => ({
    number: index === 0 ? "First up!" : `Number ${index + 1}.`,
    name: `${getSpokenName(name)}!`,
  }));

/** Say what wasn't said before. Without a voice, the reveal only has music. */
function speak(lines: string[]) {
  const missing = [...new Set(lines)].filter((line) => !voice.sounds.has(line));
  if (
    !missing.length ||
    voice.isSpeaking ||
    Date.now() - voice.failedAt < RETRY_AFTER
  ) {
    return;
  }

  voice.isSpeaking = true;
  const script =
    process.env.NODE_ENV === "production"
      ? "dist/server/speak.js"
      : "src/server/voice/speak.ts";
  const speaker = fork(path.resolve(script), { execArgv: [] });
  const timer = setTimeout(() => speaker.kill(), TIME_LIMIT);
  let isDone = false;
  const finish = (error?: Error) => {
    if (isDone) return;
    isDone = true;
    clearTimeout(timer);
    voice.isSpeaking = false;
    if (missing.every((line) => voice.sounds.has(line))) return;
    voice.failedAt = Date.now();
    console.error("Couldn't make the reveal's voice", error ?? "");
  };
  speaker.on("message", ({ line, sound }: { line: string; sound: string }) =>
    voice.sounds.set(line, sound),
  );
  speaker.on("error", finish);
  // Comes after the last message, unlike "exit"
  speaker.on("disconnect", () => finish());
  speaker.send(missing, (error) => {
    if (error) finish(error);
  });
}

/**
 * Get the voice ready, in the order the players are revealed.
 *
 * @param names - The players' names, in order.
 */
export const prepareVoice = (names: string[]) =>
  speak(getLines(names).flatMap(({ number, name }) => [number, name]));

/** What was said so far for each player, and whether more is coming. */
export function getAnnouncements(names: string[]) {
  prepareVoice(names);

  return {
    announcements: getLines(names).map(({ number, name }): Announcement => ({
      number: voice.sounds.get(number) ?? null,
      name: voice.sounds.get(name) ?? null,
    })),
    isComplete: !voice.isSpeaking,
  };
}
