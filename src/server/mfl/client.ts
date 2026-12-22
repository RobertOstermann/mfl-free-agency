import { XMLParser } from "fast-xml-parser";

import { LEAGUE_ID } from "@/shared/league";

/** Where the league lives, and where requests about no league in particular go */
const getHosts = () => ({
  league: process.env.MFL_LEAGUE_URL ?? "https://www44.myfantasyleague.com",
  api: process.env.MFL_API_URL ?? "https://api.myfantasyleague.com",
});

/** MFL limits how often it can be called, and asks for a pause between calls */
const REQUEST_GAP = process.env.MFL_LEAGUE_URL ? 0 : 1000;
const REQUEST_TIMEOUT = 30_000;
const USER_AGENT = "fantasy-league-tools/1.0";

/** MFL refused a request. The message is safe to show to the commissioner. */
export class MflError extends Error {}

let queue: Promise<unknown> = Promise.resolve();

/** Make requests one at a time, with a pause after each. */
function enqueue<TValue>(request: () => Promise<TValue>): Promise<TValue> {
  const result = queue.then(request);
  queue = result
    .catch(() => undefined)
    .then(() => new Promise((resolve) => setTimeout(resolve, REQUEST_GAP)));

  return result;
}

async function send(url: string, init: RequestInit = {}) {
  return enqueue(async () => {
    const response = await fetch(url, {
      ...init,
      headers: { "User-Agent": USER_AGENT, ...init.headers },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });
    if (response.status === 429) {
      throw new MflError("MFL is limiting requests. Wait a few minutes");
    }
    if (!response.ok) {
      throw new MflError(`MFL answered with status ${response.status}`);
    }

    return response.text();
  });
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  parseTagValue: false,
  parseAttributeValue: false,
});

/** Read the message in `<error>…</error>`, or `null` when there is none. */
function getXmlError(text: string) {
  if (!/<error/i.test(text)) return null;
  const { error } = parser.parse(text) as {
    error?: string | { "#text"?: string };
  };
  const message = typeof error === "string" ? error : error?.["#text"];

  return message?.trim().length ? message.trim() : "MFL refused the request";
}

type ExportOptions = {
  year: number;
  /** For requests about all of the NFL, not this league */
  isGlobal?: boolean;
  params?: Record<string, string>;
  cookie?: string;
};

/** Read data from MFL's export API. */
export async function exportFromMfl(
  type: string,
  { year, isGlobal = false, params = {}, cookie }: ExportOptions,
): Promise<unknown> {
  const hosts = getHosts();
  const query = new URLSearchParams({ TYPE: type, JSON: "1", ...params });
  if (!isGlobal) query.set("L", LEAGUE_ID);

  const text = await send(
    `${isGlobal ? hosts.api : hosts.league}/${year}/export?${query.toString()}`,
    { headers: cookie ? { Cookie: cookie } : {} },
  );

  let data: { error?: string | { $t?: string } };
  try {
    data = JSON.parse(text) as typeof data;
  } catch {
    throw new MflError(
      getXmlError(text) ?? `MFL sent something unreadable for ${type}`,
    );
  }
  if (data.error) {
    const { error } = data;
    throw new MflError(
      typeof error === "string" ? error : (error.$t ?? "MFL error"),
    );
  }

  return data;
}

/**
 * Sign in to MFL.
 *
 * @returns The cookie to send with requests. The password is not kept.
 */
export async function signInToMfl(
  year: number,
  username: string,
  password: string,
) {
  const text = await send(`${getHosts().api}/${year}/login`, {
    method: "POST",
    body: new URLSearchParams({
      USERNAME: username,
      PASSWORD: password,
      XML: "1",
    }),
  });
  const error = getXmlError(text);
  if (error) throw new MflError(error);

  const { status } = parser.parse(text) as {
    status?: Record<string, string> | string;
  };
  const value = typeof status === "object" ? status.MFL_USER_ID : undefined;
  if (!value) throw new MflError("MFL didn't sign you in");

  // The value is base64, whose `+`, `/` and `=` don't belong in a cookie
  return `MFL_USER_ID=${encodeURIComponent(decodeURIComponent(value))}`;
}

/**
 * Which team a signed-in account has in this league.
 *
 * @returns The franchise id, `0000` for a commissioner without a team, or
 *   `null` when the account isn't in the league.
 */
export async function getOwnFranchise(year: number, cookie: string) {
  const data = (await exportFromMfl("myleagues", {
    year,
    isGlobal: true,
    cookie,
  })) as { leagues?: { league?: MyLeague | MyLeague[] } };
  const league = [data.leagues?.league ?? []]
    .flat()
    .find(({ league_id, url }) =>
      league_id
        ? league_id === LEAGUE_ID
        : new RegExp(`/${LEAGUE_ID}(\\D|$)`).test(url ?? ""),
    );

  return league?.franchise_id ?? null;
}

type MyLeague = { league_id?: string; url?: string; franchise_id?: string };

/** Change the league with MFL's import API, signed in as the commissioner. */
export async function importToMfl(
  type: string,
  {
    year,
    cookie,
    params,
  }: { year: number; cookie: string; params: Record<string, string> },
) {
  const text = await send(`${getHosts().league}/${year}/import`, {
    method: "POST",
    headers: { Cookie: cookie },
    body: new URLSearchParams({ TYPE: type, L: LEAGUE_ID, ...params }),
  });
  const error = getXmlError(text);
  if (error) throw new MflError(error);
  // Anything but a status, such as a sign-in page, means nothing was changed
  if (!/<status|^\s*OK\b|"status"/i.test(text)) {
    throw new MflError("MFL didn't confirm the change");
  }
}
