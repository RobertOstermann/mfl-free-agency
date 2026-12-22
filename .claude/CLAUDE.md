# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Personal notes

Per-developer, gitignored overrides (skipped if the file does not exist):

@CLAUDE.local.md

## Project

Free agency for a ten-team MFL (myfantasyleague.com) fantasy football league. The commissioner moves the league through three stages, and every screen follows live:

1. **Pick players** (`entry`): each team enters up to two players whose contracts ended; one or none is fine. A team locks in when it is done, which is how "no picks" differs from "not picked yet". Two teams can enter the same player, who is still auctioned once. Picks are secret.
2. **Reveal order** (`reveal`): the order is drawn at random and shown to everyone at once as an animated video.
3. **Free agency** (`auction`): players are auctioned in order. The team with the rights can match the winning offer.

Signings are then sent to MFL. There is also a salary cap tracker.

## Stack

- One npm package. Node 24 (`.nvmrc`), npm only
- Express 5 serves tRPC 11 and, in development, Vite 8 as middleware
- React 19 with the React Compiler, TanStack Router (file based) and Query, Tailwind 4, shadcn on Base UI, Motion
- Prisma 8 (a release candidate) on Neon Postgres. Read the `prisma-8` skill before touching it

## Commands

| Command                                        | Use                                                     |
| ---------------------------------------------- | ------------------------------------------------------- |
| `npm start`                                    | The site, on the `PORT` in `.env`                       |
| `npm run checks`                               | Type check, lint and tests together                     |
| `npm run ts:check`, `npm run lint`, `npm test` | The same, one by one                                    |
| `npm run fix`                                  | Fix lint and formatting                                 |
| `npm run build`                                | Production build                                        |
| `npm run mfl:mock`                             | The site on port 3010, in memory, with a stand-in MFL   |
| `npm run contract:emit`, `npm run db:update`   | After changing `contract.prisma`                        |
| `npm run setup`                                | Set up a new checkout                                   |

## Layout

| Path                           | Contents                                                                    |
| ------------------------------ | --------------------------------------------------------------------------- |
| `src/shared`                   | Used by both sides: rules, cap math, season schema. No I/O                  |
| `src/shared/auction/engine.ts` | Every rule, as a pure function from a state and an action to the next state |
| `src/server/season.ts`             | The season: read from MFL once, then from the database                              |
| `src/server/auction/store.ts`  | The live state: saves each change, then tells everyone                      |
| `src/server/mfl`               | MFL's API: client, reads, export                                            |
| `src/server/voice`             | The reveal's announcer: a local voice model, run as its own process          |
| `src/server/session.ts`        | Sign-in                                                                     |
| `src/server/routers`           | tRPC routers                                                                |
| `src/client/context`           | The live state, for every component (`useAuction`)                          |
| `src/client/pages`             | Pages; routes only point to them                                            |
| `src/client/reveal`            | The reveal: drawn on a canvas, so it can be saved as a video                |
| `src/client/components/table`  | `DataTable` (TanStack Table 9): use it for sortable tables                   |
| `src/client/components/shadcn` | shadcn, kept close to how its CLI writes it                                 |
| `.vscode/recommended`          | VS Code settings and tasks, copied into `.vscode` by setup                  |

## Conventions

- Use the `@/` alias for imports outside the current folder. No default exports. Types over interfaces.
- Components are PascalCase `.tsx` files; other files are camelCase.
- A new rule goes in the engine, with a test. Throw `AuctionError` for a move that isn't allowed: its message is shown to the person.
- Ask for confirmation with `ConfirmDialog`, never `window.confirm`, `alert` or `prompt`.
- Colors come from the tokens in `src/styles/tailwind.css`, which also describes the look.
- Team images come from MFL and player images from ESPN. Don't add copies to the repo.
- Dependency versions are pinned exactly.

## Gotchas

- **The season is a saved copy.** Players and rosters are read from MFL once and kept in the `season` table, so they hold still during free agency. `updateSeason` reads them again and keeps players who were picked or signed, and players the commissioner added; the commissioner's edits are replaced, after a warning (`src/server/players.ts`). An edited player keeps MFL's values in `original`, to revert to. Change it only through `changeSeason`.
- **Teams come from the session.** `auction.act` ignores a team sent by the browser. Only `commissioner.actFor` takes one.
- **Secrets.** `getSnapshot` decides what each person sees. Other teams' picks (even how many) and the order must not be in it before the reveal.
- **MFL passwords** go to MFL and nowhere else: never save or log them. The commissioner's MFL cookie is only in memory, so the export needs a new sign-in after a restart.
- **MFL imports change the real league.** Never send `OVERWRITE` with `auctionResults`, or `salaries` without `APPEND=1`: both erase what isn't sent. Try changes with `npm run mfl:mock`.
- **The announcer** (`src/server/voice`) downloads its model, about 90 MB, the first time it speaks. If it fails, the reveal plays with only music. `@huggingface/transformers` is overridden in `package.json` because the version `kokoro-js` asks for has known vulnerabilities.
- MFL limits requests. Go through `src/server/mfl/client.ts`, which spaces them out.
- The dev server evaluates `src/server` again after an edit, so state that must last lives on `globalThis`.
- Without `DATABASE_URL` the auction is only in memory. If the database can't be read, the site shows an error instead of starting over.
- Don't hand-edit `src/client/router/codegen`, `src/prisma/codegen`, `contract.json` or `contract.d.ts`.
- Edit VS Code settings in `.vscode/recommended`; the copies in `.vscode` are gitignored.
