# MFL Free Agency

Free agency for our MyFantasyLeague league: teams pick the players, the order is revealed live, and everyone bids in real time. Signings go back to MFL when it's done.

## Set up

Node's version is in `.nvmrc`.

```sh
npm run setup      # Node, packages and VS Code settings
npm run db:update  # create the database tables
npm start
```

Put these in `.env.local`:

| Variable                                | Use                                                                                            |
| --------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Neon Postgres. Without them, nothing is saved                                                  |
| `SESSION_SECRET`                        | Any long random text. Without it, a restart signs everyone out                                 |
| `SEASON` | The season, such as `2026`. Worked out from the date if not set |
| `COMMISSIONER_FRANCHISE_IDS`            | MFL franchise ids that run free agency, separated by commas. `0006,0009` (Storm Dynasty and Power) if not set |

## Running free agency

Everyone signs in with their MFL account, which decides their team. The commissioner has an extra page:

1. **Pick players.** Each team picks up to two players, or none, and locks in when done. Change matching rights here if a player was traded.
2. **Reveal order.** Picks close and the order is drawn. Press "Play for everyone" when the league is watching.
3. **Free agency.** Run the auction from the bar at the bottom: open bidding, going once, going twice, sold.
4. **Send signings to MFL** from the Commissioner page.

## Trying it without MFL

```sh
npm run mfl:mock
```

This starts a stand-in for MFL and a site that uses it, at `http://localhost:3010`. Sign in with a franchise id, such as `0006`, and any password. Nothing reaches the real league or the database: the auction is only in memory.

## A new season

Nothing to do: from June on, the site uses the new season and reads its teams, rosters and eligible players from MFL the first time someone opens it. They are saved in the database, so they don't change during free agency. To read them again, press "Update from MFL" on the Commissioner page. The commissioner can also correct a player there, or add one whose contract didn't end. Added players stay after an update; corrections are replaced, after a warning.

## Checks

```sh
npm run checks
npm run build
```

## Deploying

The site runs at <https://mfl-freeagency.azurewebsites.net>. To deploy, open Actions on GitHub, choose Deploy, and press "Run workflow". It restarts the site, so don't do it during free agency.

In Azure, the app needs `DATABASE_URL`, `DATABASE_URL_UNPOOLED` and `SESSION_SECRET` as environment variables. Keep it at one instance: the live auction is in that instance's memory.
