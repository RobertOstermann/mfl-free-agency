import { z } from "zod";

import { MINIMUM_FREE_AGENT_SALARY } from "@/shared/league";

/** MFL franchise ids are strings with leading zeros, such as `0004` */
const franchiseId = z.string().regex(/^\d{4}$/);
/** MFL player ids are strings, and defenses' start with zeros */
const playerId = z.string().regex(/^\d{4,}$/);

const keptPlayerSchema = z.object({
  id: playerId,
  name: z.string().min(1),
  position: z.string().min(1),
  salary: z.number().nonnegative(),
  /** The last season of the contract */
  contractYear: z.number().int(),
});

const franchiseSchema = z.object({
  id: franchiseId,
  name: z.string().min(1),
  /** The team's icon on MFL */
  logo: z.url().nullable(),
  /** Salary cap charges, such as for dropped players */
  adjustments: z.number(),
  /** Players under contract going into free agency */
  roster: z.array(keptPlayerSchema),
});

/** The positions that can go into free agency, as MFL writes them */
export const POSITIONS = ["QB", "RB", "WR", "TE", "PK", "Def"] as const;

/** What the commissioner can correct about a player */
const editableSchema = z.object({
  position: z.string().min(1),
  /** MFL's abbreviation, such as `SFO` */
  nflTeam: z.string(),
  /** What the player made last season (or the minimum): where bidding starts */
  salary: z.number().positive(),
  /** Last season's rank at the position, by fantasy points */
  rank: z.number().int().positive().nullable(),
  /** Last season's fantasy points per game */
  average: z.number().nullable(),
  age: z.number().int().nullable(),
});

/** A correction from the commissioner */
export const candidateEditSchema = editableSchema.extend({
  position: z.enum(POSITIONS),
  nflTeam: z.string().regex(/^[A-Z]{2,3}$/),
  salary: z.number().min(MINIMUM_FREE_AGENT_SALARY).max(1000),
  average: z.number().min(-100).max(100).nullable(),
  age: z.number().int().min(18).max(60).nullable(),
});

const candidateSchema = editableSchema.extend({
  id: playerId,
  name: z.string().min(1),
  /** The team that had the player last season, and can match the winning bid */
  rightsTeamId: franchiseId,
  /** For the headshot */
  espnId: z.string().nullable(),
  /** Changed by the commissioner, until the next update from MFL */
  isEdited: z.boolean().optional(),
  /**
   * What MFL had before the edits, to go back to. Players edited before this
   * was kept don't have it
   */
  original: editableSchema.optional(),
  /** Made eligible by the commissioner, so updates keep the player */
  isAdded: z.boolean().optional(),
  /** Where an added player was under contract, to go back to if removed */
  keptBy: z
    .object({ teamId: franchiseId, player: keptPlayerSchema })
    .optional(),
});

export const seasonSchema = z
  .object({
    year: z.number().int(),
    /** When this was read from MFL, in milliseconds */
    updatedAt: z.number(),
    /** When the commissioner last changed a player since then */
    changedAt: z.number().optional(),
    franchises: z.array(franchiseSchema).min(2),
    /** Players whose contracts are up. Teams enter them into free agency */
    candidates: z.array(candidateSchema),
  })
  .superRefine((season, context) => {
    const franchiseIds = new Set(season.franchises.map(({ id }) => id));
    const seen = new Set<string>();

    season.candidates.forEach((player, index) => {
      if (!franchiseIds.has(player.rightsTeamId)) {
        context.addIssue({
          code: "custom",
          path: ["candidates", index, "rightsTeamId"],
          message: `No franchise ${player.rightsTeamId} for ${player.name}`,
        });
      }
      if (seen.has(player.id)) {
        context.addIssue({
          code: "custom",
          path: ["candidates", index, "id"],
          message: `${player.name} is listed twice`,
        });
      }
      seen.add(player.id);
    });
  });

export type Season = z.infer<typeof seasonSchema>;
export type Franchise = z.infer<typeof franchiseSchema>;
export type Candidate = z.infer<typeof candidateSchema>;
export type KeptPlayer = z.infer<typeof keptPlayerSchema>;
export type CandidateEdit = z.infer<typeof editableSchema>;
