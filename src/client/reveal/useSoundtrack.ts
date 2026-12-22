import { useEffect, useRef, useState } from "react";

import type { Soundtrack } from "@/client/reveal/sound";
import { createSoundtrack } from "@/client/reveal/sound";
import type { Announcement } from "@/shared/announcement";

/**
 * The reveal's sound, which is on unless it's turned off. Browsers keep a page
 * silent until the person has clicked or typed on it; then it starts by
 * itself.
 */
export function useSoundtrack(
  playerCount: number | undefined,
  announcements: Announcement[],
) {
  const [isOn, setIsOn] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<{ context: AudioContext; track: Soundtrack }>(null);

  useEffect(() => {
    if (!isOn || playerCount === undefined) return undefined;
    const context = new AudioContext();
    const track = createSoundtrack(context, context.destination, playerCount);
    audioRef.current = { context, track };
    const start = () => {
      if (context.state === "suspended") void context.resume();
    };
    const showState = () => setIsPlaying(context.state === "running");
    context.addEventListener("statechange", showState);
    window.addEventListener("click", start);
    window.addEventListener("keydown", start);

    return () => {
      context.removeEventListener("statechange", showState);
      window.removeEventListener("click", start);
      window.removeEventListener("keydown", start);
      audioRef.current = null;
      setIsPlaying(false);
      void context.close();
    };
  }, [isOn, playerCount]);

  useEffect(() => {
    audioRef.current?.track.setAnnouncements(announcements);
  }, [announcements, isOn, playerCount]);

  return {
    isPlaying,
    toggle: () => {
      // Still blocked by the browser: this click is what starts it
      if (isOn && !isPlaying) void audioRef.current?.context.resume();
      else setIsOn(!isOn);
    },
    /** Play what is due, on every frame */
    update: (time: number) => {
      const audio = audioRef.current;
      // Sounds made while it's blocked would all play at once later
      if (audio?.context.state === "running") audio.track.update(time);
    },
  };
}
