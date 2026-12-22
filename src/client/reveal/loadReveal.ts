import type { RevealData } from "@/client/reveal/drawReveal";
import { formatMoney } from "@/client/utilities/format";
import { getHeadshot, getNflTeam } from "@/shared/nfl";
import type { Candidate, Season } from "@/shared/season";

/** Load an image that a canvas can record, or `null` when it doesn't load. */
function loadImage(url: string | null) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    if (!url) {
      resolve(null);

      return;
    }
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

/** Get everything the reveal draws. */
export async function loadReveal(
  season: Season,
  freeAgents: Candidate[],
  entries: Record<string, string[]>,
): Promise<RevealData> {
  const teamName = (id: string) =>
    season.franchises.find((team) => team.id === id)?.name ?? id;

  const [players] = await Promise.all([
    Promise.all(
      freeAgents.map(async (player) => {
        const nflTeam = getNflTeam(player.nflTeam);
        const [photo, logo] = await Promise.all([
          loadImage(getHeadshot(player.espnId)),
          loadImage(nflTeam.logo),
        ]);

        return {
          name: player.name,
          detail: [
            `${player.position}${player.rank ?? ""}`,
            nflTeam.name,
            ...(player.average === null
              ? []
              : [`${player.average.toFixed(1)} PPG`]),
          ].join("  ·  "),
          color: nflTeam.color,
          salary: formatMoney(player.salary),
          rights: teamName(player.rightsTeamId),
          pickedBy: Object.entries(entries)
            .filter(([, picks]) => picks.includes(player.id))
            .map(([teamId]) => teamName(teamId))
            .join(" & "),
          photo,
          logo,
        };
      }),
    ),
    document.fonts.load("700 40px Oswald"),
  ]);

  return { year: season.year, players };
}
