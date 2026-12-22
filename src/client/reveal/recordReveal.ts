import type { RevealData } from "@/client/reveal/drawReveal";
import { drawReveal, HEIGHT, WIDTH } from "@/client/reveal/drawReveal";
import { createSoundtrack } from "@/client/reveal/sound";
import { getRevealLength } from "@/client/reveal/timeline";
import type { Announcement } from "@/shared/announcement";

const FORMATS = [
  { mimeType: "video/mp4;codecs=avc1.42E01F,mp4a.40.2", extension: "mp4" },
  { mimeType: "video/webm;codecs=vp9,opus", extension: "webm" },
  { mimeType: "video/webm", extension: "webm" },
];

export const canRecord = () =>
  typeof MediaRecorder !== "undefined" &&
  FORMATS.some(({ mimeType }) => MediaRecorder.isTypeSupported(mimeType));

/**
 * Record the reveal as a video file. It takes as long as the reveal does, and
 * browsers stop drawing in a tab that isn't showing.
 *
 * @param data - What the reveal draws.
 * @param announcements - What the voice says for each player.
 * @param onProgress - Called with how much is done, from 0 to 1.
 * @param signal - Stops the recording.
 */
export async function recordReveal(
  data: RevealData,
  announcements: Announcement[],
  onProgress: (done: number) => void,
  signal: AbortSignal,
) {
  const format = FORMATS.find(({ mimeType }) =>
    MediaRecorder.isTypeSupported(mimeType),
  );
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!format || !context) throw new Error("This browser can't record video");

  const audio = new AudioContext();
  const speaker = audio.createMediaStreamDestination();
  const sound = createSoundtrack(audio, speaker, data.players.length);
  sound.setAnnouncements(announcements);
  const recorder = new MediaRecorder(
    new MediaStream([
      ...canvas.captureStream(30).getTracks(),
      ...speaker.stream.getTracks(),
    ]),
    { mimeType: format.mimeType, videoBitsPerSecond: 6_000_000 },
  );
  const parts: Blob[] = [];
  recorder.ondataavailable = ({ data: part }) => parts.push(part);
  const stopped = new Promise((resolve) => {
    recorder.onstop = resolve;
  });

  const length = getRevealLength(data.players.length);
  drawReveal(context, 0, data);
  recorder.start(1000);
  const start = performance.now();
  await new Promise<void>((resolve) => {
    const draw = () => {
      const time = performance.now() - start;
      if (signal.aborted || time >= length) {
        resolve();

        return;
      }
      sound.update(time);
      drawReveal(context, time, data);
      onProgress(time / length);
      requestAnimationFrame(draw);
    };
    draw();
  });
  recorder.stop();
  await stopped;
  await audio.close();
  if (signal.aborted) return null;

  return {
    blob: new Blob(parts, { type: format.mimeType }),
    name: `free-agency-${data.year}.${format.extension}`,
  };
}
