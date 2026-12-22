import { describe, expect, it } from "vitest";

import { getCues } from "@/client/reveal/drawReveal";
import { getRevealLength, getScenes } from "@/client/reveal/timeline";

describe("getScenes", () => {
  it("goes from the first player to the last, with no gaps", () => {
    const scenes = getScenes(3);

    expect(
      scenes.map((scene) =>
        scene.type === "player" ? scene.index : scene.type,
      ),
    ).toEqual(["intro", 0, 1, 2, "board"]);
    scenes.slice(1).forEach((scene, index) => {
      const previous = scenes[index]!;
      expect(scene.start).toBe(previous.start + previous.length);
    });
    expect(getRevealLength(3)).toBe(scenes[4]!.start + scenes[4]!.length);
  });
});

describe("getCues", () => {
  it("follows every scene, and ends with the video", () => {
    const cues = getCues(3);

    expect(
      cues.flatMap((cue) =>
        cue.type === "number" && cue.scene === "player" ? [cue.index] : [],
      ),
    ).toEqual([0, 1, 2]);
    expect(cues.filter(({ type }) => type === "row")).toHaveLength(3);
    const ends = cues.map((cue) => cue.at + ("length" in cue ? cue.length : 0));
    expect(Math.max(...ends)).toBe(getRevealLength(3));
  });
});
