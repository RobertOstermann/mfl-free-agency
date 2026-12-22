/**
 * MFL's NFL team abbreviations: ESPN's abbreviation (for logos), the team's
 * city or region, its name and its main color.
 */
const NFL_TEAMS: Record<
  string,
  { espn: string; city: string; name: string; color: string }
> = {
  ARI: { espn: "ari", city: "Arizona", name: "Cardinals", color: "#97233f" },
  ATL: { espn: "atl", city: "Atlanta", name: "Falcons", color: "#a71930" },
  BAL: { espn: "bal", city: "Baltimore", name: "Ravens", color: "#4b2fa3" },
  BUF: { espn: "buf", city: "Buffalo", name: "Bills", color: "#1f5fc4" },
  CAR: { espn: "car", city: "Carolina", name: "Panthers", color: "#0085ca" },
  CHI: { espn: "chi", city: "Chicago", name: "Bears", color: "#c83803" },
  CIN: { espn: "cin", city: "Cincinnati", name: "Bengals", color: "#fb4f14" },
  CLE: { espn: "cle", city: "Cleveland", name: "Browns", color: "#ff3c00" },
  DAL: { espn: "dal", city: "Dallas", name: "Cowboys", color: "#2a5fb0" },
  DEN: { espn: "den", city: "Denver", name: "Broncos", color: "#fb4f14" },
  DET: { espn: "det", city: "Detroit", name: "Lions", color: "#0076b6" },
  GBP: { espn: "gb", city: "Green Bay", name: "Packers", color: "#2b6b51" },
  HOU: { espn: "hou", city: "Houston", name: "Texans", color: "#a71930" },
  IND: { espn: "ind", city: "Indianapolis", name: "Colts", color: "#1f5fb0" },
  JAC: { espn: "jax", city: "Jacksonville", name: "Jaguars", color: "#006778" },
  KCC: { espn: "kc", city: "Kansas City", name: "Chiefs", color: "#e31837" },
  LAC: { espn: "lac", city: "Los Angeles", name: "Chargers", color: "#0080c6" },
  LAR: { espn: "lar", city: "Los Angeles", name: "Rams", color: "#1f57c4" },
  LVR: { espn: "lv", city: "Las Vegas", name: "Raiders", color: "#a5acaf" },
  MIA: { espn: "mia", city: "Miami", name: "Dolphins", color: "#008e97" },
  MIN: { espn: "min", city: "Minnesota", name: "Vikings", color: "#6a3fb0" },
  NEP: { espn: "ne", city: "New England", name: "Patriots", color: "#c60c30" },
  NOS: { espn: "no", city: "New Orleans", name: "Saints", color: "#d3bc8d" },
  NYG: { espn: "nyg", city: "New York", name: "Giants", color: "#2447b5" },
  NYJ: { espn: "nyj", city: "New York", name: "Jets", color: "#178a5c" },
  PHI: { espn: "phi", city: "Philadelphia", name: "Eagles", color: "#0a7a83" },
  PIT: { espn: "pit", city: "Pittsburgh", name: "Steelers", color: "#ffb612" },
  SEA: { espn: "sea", city: "Seattle", name: "Seahawks", color: "#69be28" },
  SFO: { espn: "sf", city: "San Francisco", name: "49ers", color: "#c0202a" },
  TBB: { espn: "tb", city: "Tampa Bay", name: "Buccaneers", color: "#d50a0a" },
  TEN: { espn: "ten", city: "Tennessee", name: "Titans", color: "#4b92db" },
  WAS: {
    espn: "wsh",
    city: "Washington",
    name: "Commanders",
    color: "#8a2432",
  },
};

/** Team names by MFL's abbreviation, with `FA` for players without a team */
export const NFL_TEAMS_BY_ID: Record<string, string> = {
  FA: "Free agent",
  ...Object.fromEntries(
    Object.entries(NFL_TEAMS)
      .map(([id, { name }]) => [id, name] as const)
      .sort(([, a], [, b]) => a.localeCompare(b)),
  ),
};

/** What else finds a team in a search: its city and abbreviations */
export const NFL_KEYWORDS: Record<string, string> = Object.fromEntries(
  Object.entries(NFL_TEAMS).map(([id, { espn, city }]) => [
    id,
    `${city} ${id} ${espn}`,
  ]),
);

export function getNflTeam(abbreviation: string) {
  const team = NFL_TEAMS[abbreviation];

  return {
    name: team?.name ?? "Free agent",
    color: team?.color ?? "#3a4e65",
    logo: team
      ? `https://a.espncdn.com/i/teamlogos/nfl/500/${team.espn}.png`
      : null,
  };
}

export function getHeadshot(espnId: string | null) {
  return espnId
    ? `https://a.espncdn.com/i/headshots/nfl/players/full/${espnId}.png`
    : null;
}
