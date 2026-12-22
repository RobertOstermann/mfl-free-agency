/**
 * A stand-in for MFL and a site that uses it, to sign in as any team and try
 * the export without touching the real league.
 *
 * Usage: npm run mfl:mock, then open http://localhost:3010. It can run next to
 * `npm start`. The auction is only in memory, never in the real database.
 *
 * Sign in with a franchise id, such as 0006, as the username. Any password but
 * `wrong` works. Rosters start as the kept players, before free agency, and
 * imports change them in memory. Everything else is read from MFL.
 */

import express from "express";
import { XMLParser } from "fast-xml-parser";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";

import { readSeasonFromMfl } from "@/server/mfl/season";
import { getSeasonYear } from "@/server/season";
import { LEAGUE_ID } from "@/shared/league";

const PORT = 4400;
const SITE_PORT = 3010;
const SITE_HMR_PORT = 3011;

console.info("Reading the season from MFL…");
const season = await readSeasonFromMfl(getSeasonYear(), {
  previous: null,
  keepIds: new Set(),
});

type Player = { id: string; salary: string; contractYear: string };
const rosters = new Map<string, Player[]>(
  season.franchises.map(({ id, roster }) => [
    id,
    roster.map((player) => ({
      id: player.id,
      salary: String(player.salary),
      contractYear: String(player.contractYear),
    })),
  ]),
);

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  parseAttributeValue: false,
  isArray: (name, _path, _isLeaf, isAttribute) =>
    !isAttribute && (name === "auction" || name === "player"),
});
const answers = new Map<string, Promise<string>>();
const app = express();
app.use(express.urlencoded({ extended: false, limit: "5mb" }));

const getFranchise = (cookie = "") =>
  /MFL_USER_ID=([^;]+)/.exec(decodeURIComponent(cookie))?.[1]?.slice(0, 4);

app.post("/:year/login", (request, response) => {
  const { USERNAME, PASSWORD } = request.body as Record<string, string>;
  response
    .type("xml")
    .send(
      PASSWORD === "wrong" || !/^\d{4}$/.test(USERNAME ?? "")
        ? "<error>Invalid Password</error>"
        : `<status MFL_USER_ID="${USERNAME}+a/b=">OK</status>`,
    );
});

app.get("/:year/export", async (request, response) => {
  const { TYPE, L } = request.query as Record<string, string>;
  const franchise = getFranchise(request.headers.cookie);

  if (TYPE === "myleagues") {
    response.json({
      leagues: franchise
        ? { league: { league_id: LEAGUE_ID, franchise_id: franchise } }
        : {},
    });

    return;
  }
  if (TYPE === "rosters" && Number(request.params.year) === season.year) {
    response.json({
      rosters: {
        franchise: [...rosters].map(([id, player]) => ({ id, player })),
      },
    });

    return;
  }

  const host = L
    ? "https://www44.myfantasyleague.com"
    : "https://api.myfantasyleague.com";
  const url = `${host}${request.originalUrl}`;
  if (!answers.has(url)) {
    const previous = [...answers.values()].at(-1) ?? Promise.resolve("");
    answers.set(
      url,
      previous
        .catch(() => undefined)
        .then(() => new Promise((resolve) => setTimeout(resolve, 1000)))
        .then(() => fetch(url, { headers: { "User-Agent": "mock/1.0" } }))
        .then((answer) => answer.text()),
    );
  }
  response.type("json").send(await answers.get(url));
});

app.post("/:year/import", (request, response) => {
  const body = request.body as Record<string, string>;
  const refuse = (message: string) =>
    response.type("xml").send(`<error>${message}</error>`);
  if (!getFranchise(request.headers.cookie)) {
    refuse("API requires a logged in user");

    return;
  }

  const all = [...rosters.values()];
  if (body.TYPE === "auctionResults") {
    const data = parser.parse(body.DATA ?? "") as {
      auctionResults: {
        auctionUnit: {
          auction: { player: string; franchise: string; winningBid: string }[];
        };
      };
    };
    for (const item of data.auctionResults.auctionUnit.auction) {
      rosters.get(item.franchise)?.push({
        id: item.player,
        salary: item.winningBid,
        contractYear: "",
      });
    }
  } else if (body.TYPE === "fcfsWaiver") {
    rosters
      .get(body.FRANCHISE_ID ?? "")
      ?.push({ id: body.ADD ?? "", salary: "1.00", contractYear: "" });
  } else if (body.TYPE === "salaries") {
    const data = parser.parse(body.DATA ?? "") as {
      salaries: { leagueUnit: { player: Player[] } };
    };
    if (body.APPEND !== "1") {
      all.flat().forEach((player) => {
        player.salary = "";
        player.contractYear = "";
      });
    }
    for (const item of data.salaries.leagueUnit.player) {
      const player = all.flat().find(({ id }) => id === item.id);
      if (player) Object.assign(player, item);
    }
  } else {
    refuse(`Unknown type ${body.TYPE}`);

    return;
  }
  console.info(body.TYPE, body.DATA ?? body.ADD);
  response.type("xml").send("<status>OK</status>");
});

/** Start the site against the mock, apart from the real database and sessions */
function startSite() {
  const mockUrl = `http://localhost:${PORT}`;
  const site = spawn("tsx", ["watch", "./src/server/server.ts"], {
    stdio: "inherit",
    env: {
      ...process.env,
      PORT: String(SITE_PORT),
      HMR_PORT: String(SITE_HMR_PORT),
      MFL_LEAGUE_URL: mockUrl,
      MFL_API_URL: mockUrl,
      // Empty rather than left out, so `.env.local` doesn't fill them in
      DATABASE_URL: "",
      DATABASE_URL_UNPOOLED: "",
      // Its own, so signing in here never counts on the real site
      SESSION_SECRET: randomBytes(32).toString("hex"),
    },
  });

  site.on("error", (error) => {
    console.error("The site could not start", error);
    process.exit(1);
  });
  site.on("exit", (code) => process.exit(code ?? 0));
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
    process.on(signal, () => site.kill(signal));
  }
}

app.listen(PORT, (error) => {
  if (error) throw error;
  console.info(`Mock MFL at http://localhost:${PORT}`);
  startSite();
});
