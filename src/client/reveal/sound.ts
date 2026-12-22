import type { RevealCue } from "@/client/reveal/drawReveal";
import { getCues } from "@/client/reveal/drawReveal";
import type { Announcement } from "@/shared/announcement";
import { VOICE_RATE } from "@/shared/announcement";

/** Chords as MIDI notes, lowest first */
const D_MINOR = [38, 45, 50, 53, 57];
const D_MAJOR = [38, 45, 50, 54, 57];
/** For the players after the first, the last of whom gets the first of these */
const PROGRESSION = [
  [33, 45, 52, 57, 61],
  [31, 43, 50, 55, 58],
  [34, 46, 53, 58, 62],
  D_MINOR,
];
/** The notes the board's rows step up through */
const SCALE = [62, 64, 66, 69, 71];
/** A longer gap between frames means the tab was hidden */
const MAX_GAP = 500;

const toFrequency = (note: number) => 440 * 2 ** ((note - 69) / 12);

function getChord(cue: RevealCue, playerCount: number) {
  if (cue.scene === "player" && cue.index > 0) {
    // Counted from the end, so the last one always leads into the board
    return PROGRESSION[(playerCount - 1 - cue.index) % PROGRESSION.length]!;
  }

  return cue.scene === "intro" ? D_MINOR : D_MAJOR;
}

/** Turn an announcement's samples into something that can be played. */
function readVoice(context: BaseAudioContext, sound: string) {
  const bytes = Uint8Array.from(atob(sound), (char) => char.charCodeAt(0));
  const samples = new Int16Array(bytes.buffer);
  const buffer = context.createBuffer(1, samples.length, VOICE_RATE);
  buffer
    .getChannelData(0)
    .set(Float32Array.from(samples, (sample) => sample / 32768));

  return buffer;
}

/** Fading noise, which makes sounds ring as if in a large hall */
function createEcho(context: BaseAudioContext, seconds: number) {
  const length = Math.round(context.sampleRate * seconds);
  const echo = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const samples = echo.getChannelData(channel);
    for (let index = 0; index < length; index += 1) {
      samples[index] = (Math.random() * 2 - 1) * (1 - index / length) ** 3;
    }
  }

  return echo;
}

/**
 * Makes the reveal's music and sounds, so there are no audio files to host.
 *
 * @param context - What makes the sound.
 * @param output - Where it goes: the speakers, or a recording.
 * @param playerCount - How many players are revealed.
 */
export function createSoundtrack(
  context: BaseAudioContext,
  output: AudioNode,
  playerCount: number,
) {
  const cues = getCues(playerCount);

  // Keeps sounds that overlap from distorting
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 8;
  limiter.attack.value = 0.004;
  limiter.release.value = 0.25;
  limiter.connect(output);
  const mix = context.createGain();
  mix.gain.value = 0.7;
  // Turned down while the voice speaks
  const music = context.createGain();
  music.connect(limiter);
  mix.connect(music);
  const hall = context.createConvolver();
  hall.buffer = createEcho(context, 2.6);
  const hallLevel = context.createGain();
  hallLevel.gain.value = 0.35;
  mix.connect(hall).connect(hallLevel).connect(music);

  /** A level that rises to a peak, then fades out */
  const createLevel = (peak: number, attack: number, length: number) => {
    const now = context.currentTime;
    const level = context.createGain();
    level.gain.setValueAtTime(0.0001, now);
    level.gain.exponentialRampToValueAtTime(peak, now + attack);
    level.gain.exponentialRampToValueAtTime(0.0001, now + length);
    level.connect(mix);

    return level;
  };

  const playTone = (
    type: OscillatorType,
    frequency: number,
    target: AudioNode,
    length: number,
    detune = 0,
  ) => {
    const tone = context.createOscillator();
    tone.type = type;
    tone.frequency.value = frequency;
    tone.detune.value = detune;
    tone.connect(target);
    tone.start();
    tone.stop(context.currentTime + length);

    return tone;
  };

  /** A deep, soft drum */
  const playDrum = (peak: number, length: number) => {
    const now = context.currentTime;
    // The higher one is for speakers too small to play the lower one
    for (const [pitch, share] of [
      [46, 1],
      [92, 0.35],
    ] as const) {
      const drum = playTone(
        "sine",
        pitch,
        createLevel(peak * share, 0.006, length),
        length,
      );
      drum.frequency.setValueAtTime(pitch * 2.4, now);
      drum.frequency.exponentialRampToValueAtTime(pitch, now + 0.12);
    }
  };

  /** A chord played like brass: it opens up, then settles */
  const playBrass = (chord: number[], peak: number, length: number) => {
    const now = context.currentTime;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(250, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.09);
    filter.frequency.exponentialRampToValueAtTime(350, now + length);
    filter.connect(createLevel(peak, 0.04, length));
    for (const note of chord) {
      for (const detune of [-7, 7]) {
        playTone("sawtooth", toFrequency(note), filter, length, detune);
      }
    }
  };

  const playBell = (note: number, peak: number, length: number) => {
    const frequency = toFrequency(note);
    playTone("sine", frequency, createLevel(peak, 0.005, length), length);
    playTone(
      "sine",
      frequency * 3,
      createLevel(peak * 0.15, 0.005, length / 3),
      length / 3,
    );
  };

  /** Say something over the music, after a delay in seconds */
  const speak = (sound: string | null | undefined, delay: number) => {
    if (!sound) return;
    const start = context.currentTime + delay;
    const speech = context.createBufferSource();
    const level = context.createGain();
    speech.buffer = readVoice(context, sound);
    level.gain.value = 1.1;
    speech.connect(level).connect(limiter);
    speech.start(start);
    music.gain.setTargetAtTime(0.4, start - 0.05, 0.05);
    music.gain.setTargetAtTime(1, start + speech.buffer.duration, 0.3);
  };

  /** A quiet chord under a whole scene, which overlaps with the next */
  const playPad = (chord: number[], length: number) => {
    const now = context.currentTime;
    const fade = Math.min(0.8, length / 2);
    const filter = context.createBiquadFilter();
    const level = context.createGain();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(380, now);
    filter.frequency.linearRampToValueAtTime(750, now + length);
    level.gain.setValueAtTime(0, now);
    level.gain.linearRampToValueAtTime(0.06, now + fade);
    level.gain.setValueAtTime(0.06, now + length - fade);
    level.gain.linearRampToValueAtTime(0, now + length);
    filter.connect(level).connect(mix);
    for (const note of chord) {
      for (const detune of [-5, 5]) {
        playTone("sawtooth", toFrequency(note), filter, length, detune);
      }
    }
  };

  const play = (cue: RevealCue) => {
    const chord = getChord(cue, playerCount);
    const announcement =
      cue.scene === "player" ? announcements[cue.index] : undefined;
    switch (cue.type) {
      case "scene":
        playPad(chord, cue.length / 1000);
        break;
      case "title":
        playDrum(0.5 + cue.step * 0.15, 1.4);
        playBrass(chord.slice(0, 3 + cue.step), 0.07 + cue.step * 0.02, 1.8);
        break;
      case "number":
        playDrum(0.7, 1);
        speak(announcement?.number, 0.12);
        break;
      case "player":
        speak(announcement?.name, 0.25);
        break;
      case "row":
        playBell(
          SCALE[cue.step % SCALE.length]! +
            12 * (Math.floor(cue.step / SCALE.length) % 3),
          0.07,
          0.9,
        );
        break;
    }
  };

  let announcements: Announcement[] = [];
  let previous: number | null = null;
  let pad: RevealCue | null = null;

  return {
    /** What to say for each player. More can follow while it plays. */
    setAnnouncements(next: Announcement[]) {
      announcements = next;
    },
    /** Play what is due. Call it on every frame, with the reveal's time. */
    update(time: number) {
      const last = previous;
      previous = time;
      const isSteady = last !== null && time >= last && time - last < MAX_GAP;
      for (const cue of cues) {
        if (cue.type === "scene") {
          // Also one already under way, when the sound is turned on late
          const left = cue.at + cue.length - time;
          if (cue !== pad && time >= cue.at && left > MAX_GAP) {
            // Two scenes overlap for a moment: only the later one is new
            const isLatest = !cues.some(
              (other) =>
                other.type === "scene" && other.at > cue.at && other.at <= time,
            );
            if (isLatest) {
              pad = cue;
              play({ ...cue, length: left });
            }
          }
        } else if (isSteady && cue.at > last && cue.at <= time) play(cue);
      }
    },
  };
}

export type Soundtrack = ReturnType<typeof createSoundtrack>;
