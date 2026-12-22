/** The MFL league this site runs free agency for */
export const LEAGUE_ID = "30916";

/** Salary cap per team, in dollars */
export const SALARY_CAP = 125;

/** Players on a full roster */
export const ROSTER_SIZE = 16;

/** The least a free agent's salary can be when bidding opens */
export const MINIMUM_FREE_AGENT_SALARY = 7;

/** Bids are multiples of this, in dollars */
export const BID_STEP = 0.5;

/** Players each team enters into free agency */
export const ENTRIES_PER_TEAM = 2;

/** Contract lengths a team can offer, in years */
export const CONTRACT_YEARS = [2, 3, 4] as const;

export type ContractYears = (typeof CONTRACT_YEARS)[number];

/** Names longer than this are replaced by the team's MFL abbreviation */
const MAX_TEAM_NAME_LENGTH = 20;

/** The name to show for a team, which on MFL can be a whole sentence. */
export function getTeamName(name: string, abbreviation?: string) {
  if (name.length <= MAX_TEAM_NAME_LENGTH) return name;

  return abbreviation?.length ? abbreviation : name;
}

/** The last season of a contract, which is what MFL stores. */
export function getExpiryYear(season: number, years: number) {
  return season + years - 1;
}

/** Round to cents, so sums of salaries don't drift. */
export function roundMoney(amount: number) {
  return Math.round(amount * 100) / 100;
}
