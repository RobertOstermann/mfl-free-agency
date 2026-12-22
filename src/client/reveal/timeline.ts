/** Lengths of the reveal's scenes, in milliseconds */
const INTRO = 6500;
const PLAYER = 4800;
const FIRST_PLAYER = 7000;
const BOARD = 9000;

export type RevealScene =
  | { type: "intro"; start: number; length: number }
  | { type: "player"; index: number; start: number; length: number }
  | { type: "board"; start: number; length: number };

/**
 * The scenes of a reveal: an intro, every player from the first to the last,
 * and the whole order.
 */
export function getScenes(playerCount: number): RevealScene[] {
  const scenes: RevealScene[] = [{ type: "intro", start: 0, length: INTRO }];
  let start = INTRO;
  for (let index = 0; index < playerCount; index += 1) {
    const length = index === 0 ? FIRST_PLAYER : PLAYER;
    scenes.push({ type: "player", index, start, length });
    start += length;
  }
  scenes.push({ type: "board", start, length: BOARD });

  return scenes;
}

export function getRevealLength(playerCount: number) {
  const last = getScenes(playerCount).at(-1);

  return last ? last.start + last.length : 0;
}
