/** Samples per second in an announcement's sound */
export const VOICE_RATE = 24_000;

/**
 * What the voice says for one player: 16-bit samples in base64, or `null`
 * without a voice.
 */
export type Announcement = { number: string | null; name: string | null };
