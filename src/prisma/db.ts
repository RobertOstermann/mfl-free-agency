import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";

import type { Contract } from "@/prisma/contract";
import contractJson from "@/prisma/contract.json" with { type: "json" };

/** Create a client. It connects on the first query. */
export const createDb = (url: string) =>
  postgres({ contract: contractFromJson<Contract>(contractJson), url });
