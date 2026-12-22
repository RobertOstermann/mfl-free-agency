import { afterEach, describe, expect, it, vi } from "vitest";

import { exportSignings } from "@/server/mfl/export";
import type { AuctionState } from "@/shared/auction/types";
import type { Season } from "@/shared/season";

// Before the imports: the pause between requests is only for the real MFL
vi.hoisted(() => {
  process.env.MFL_LEAGUE_URL = "http://mfl.test";
});

const season: Season = {
  year: 2026,
  updatedAt: 0,
  franchises: ["0001", "0002"].map((id) => ({
    id,
    name: id,
    logo: null,
    adjustments: 0,
    roster: [],
  })),
  candidates: ["10001", "10002", "10003"].map((id) => ({
    id,
    name: `Player ${id}`,
    position: "WR",
    nflTeam: "CIN",
    salary: 7,
    rightsTeamId: "0001",
    rank: null,
    average: null,
    age: null,
    espnId: null,
  })),
};

const signing = { salary: 12.5, years: 3, kept: false, bidderId: null, at: 0 };
const signings: AuctionState["signings"] = {
  "10001": { ...signing, teamId: "0001" },
  "10002": { ...signing, teamId: "0001" },
  "10003": { ...signing, teamId: null, years: null },
};

/** Pretend to be MFL. Returns the imports it was sent. */
function mockMfl(
  rosters: Record<
    string,
    { id: string; salary: string; contractYear: string }[]
  >,
  answer: (type: string) => string = () => "<status>OK</status>",
) {
  const imports: Record<string, string>[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((_url: string, init: RequestInit) => {
      if (init.method !== "POST") {
        return Promise.resolve(
          Response.json({
            rosters: {
              franchise: Object.entries(rosters).map(([id, player]) => ({
                id,
                player,
              })),
            },
          }),
        );
      }
      const body = Object.fromEntries(init.body as URLSearchParams) as Record<
        string,
        string
      >;
      imports.push(body);
      const text = answer(body.TYPE ?? "");
      if (body.TYPE === "auctionResults" && !text.includes("error")) {
        for (const [, id = "", team = ""] of (body.DATA ?? "").matchAll(
          /player="(\d+)" franchise="(\d+)"/g,
        )) {
          rosters[team]?.push({ id, salary: "12.50", contractYear: "" });
        }
      }

      return Promise.resolve(new Response(text));
    }),
  );

  return imports;
}

const run = () =>
  exportSignings({
    season,
    signings,
    playerIds: ["10001", "10002"],
    method: "auction",
    cookie: "MFL_USER_ID=x",
  });

afterEach(() => vi.unstubAllGlobals());

describe("exportSignings", () => {
  it("adds players and then sets salaries, without erasing anything", async () => {
    const imports = mockMfl({ "0001": [], "0002": [] });
    await run();

    expect(imports.map(({ TYPE }) => TYPE)).toEqual([
      "auctionResults",
      "salaries",
    ]);
    expect(imports[0]).not.toHaveProperty("OVERWRITE");
    expect(imports[0]?.DATA).not.toContain("10003");
    expect(imports[1]?.APPEND).toBe("1");
    expect(imports[1]?.DATA).toContain(
      '<player id="10001" salary="12.50" contractYear="2028"/>',
    );
  });

  it("leaves players alone who are done or on another roster", async () => {
    const imports = mockMfl({
      "0001": [{ id: "10001", salary: "12.50", contractYear: "2028" }],
      "0002": [{ id: "10002", salary: "7", contractYear: "2026" }],
    });
    const { rows, errors } = await run();

    expect(imports).toEqual([]);
    expect(errors).toEqual([]);
    expect(rows.map(({ status }) => status)).toEqual(["done", "conflict"]);
  });

  it("reports what MFL refuses, and sets no salary for missing players", async () => {
    const imports = mockMfl(
      { "0001": [], "0002": [] },
      () => "<error>Not a commissioner</error>",
    );
    const { rows, errors } = await run();

    expect(imports).toHaveLength(1);
    expect(errors).toEqual(["Adding players: Not a commissioner"]);
    expect(rows.every(({ status }) => status === "add")).toBe(true);
  });
});
