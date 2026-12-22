/**
 * Says lines out loud with Kokoro, a voice model that runs on this computer. It
 * is downloaded the first time (about 90 MB).
 *
 * Runs as its own process, started by `voice.ts`: speaking keeps a processor
 * busy, which would hold up everyone's requests, and the model's memory is
 * freed when it ends. Node runs this file as it is, so it can't use `@/`.
 */

import { KokoroTTS } from "kokoro-js";

const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
/** Quieter than this is silence */
const SILENCE = 0.01;

/** Sound as 16-bit samples, without the silence around it */
function pack(samples: Float32Array) {
  const isLoud = (sample: number) => Math.abs(sample) > SILENCE;
  const start = Math.max(samples.findIndex(isLoud), 0);
  const end = samples.findLastIndex(isLoud) + 1;
  const packed = Int16Array.from(
    samples.subarray(start, end),
    (sample) => Math.max(-1, Math.min(sample, 1)) * 32767,
  );

  return Buffer.from(packed.buffer).toString("base64");
}

process.once("message", async (lines: string[]) => {
  const voice = await KokoroTTS.from_pretrained(MODEL, {
    dtype: "q8",
    device: "cpu",
  });
  for (const line of lines) {
    const { audio } = await voice.generate(line, { voice: "am_michael" });
    const message = { line, sound: pack([audio].flat()[0]!) };
    // Disconnecting before it is sent would lose it
    await new Promise((resolve) => process.send?.(message, resolve));
  }
  process.disconnect();
});
