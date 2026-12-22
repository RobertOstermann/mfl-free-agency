---
name: update-packages
description: >-
  Update MFL Free Agency's npm packages. Finds outdated packages, bumps them to
  their latest versions (except the held ones, such as typescript), runs npm
  audit fix, makes the code changes the new versions need, verifies with
  ts:check, lint, tests and build, and stages the result without committing. Use
  when asked to update, upgrade, bump, or refresh packages or dependencies, fix
  npm audit vulnerabilities, or check what's outdated, even if the user just
  says "deps" or "package updates".
argument-hint: "[optional: specific packages, or 'patch'/'minor' to skip majors]"
---

# Update packages

Bring `package.json` and `package-lock.json` up to date, leave the code working on the new versions, and stage everything for the user to review and commit. `.claude/CLAUDE.md` is the source of the house rules below; when they disagree, CLAUDE.md wins.

The user commits. Stage the changes; don't commit, push, or open a PR.

## What never gets updated

| Package | Why |
|---|---|
| `typescript` | Held. ESLint, the editor and `ts:check` all use it. |
| `prisma`, `@prisma/orm-postgres` | Prisma 8 is a release candidate, and `@prisma/orm-postgres` moves with it. Move both only when asked, with the `prisma-8` skill's upgrade steps, then run `npm run contract:emit`. |
| `@prisma/cli-engine` | Follows the peer range of `@prisma/orm-postgres`. |
| `oxc-transform-react` | Follows the peer range of `@vitejs/plugin-react`. |

If the user asks to move a held package, do it as its own step and treat it as a major.

Peer ranges hold back other packages too. Leave a package on its current version when the new one's peer range excludes something that stays installed, or when a package that stays put doesn't accept the new version. List it in the summary as blocked, with the peer range and who sets it. Don't use `--force` or `--legacy-peer-deps`, because they install a combination nobody has tested.

`@types/node` follows the Node version in the root `.nvmrc`, not the newest Node: the newest release on the same major whose minor is no higher than `.nvmrc`'s. When `@types/node` is ahead of `.nvmrc`, the script shows a `downgrade`; install it like any other update.

## 1. Check the starting point

1. `git status --short`. Note files with uncommitted changes so you can leave them out when staging, and tell the user at the end. Don't stash or discard them. If `package.json` or `package-lock.json` are already dirty, ask the user before going on.
2. `node --version` must match `.nvmrc`, because the `preinstall` script fails any install on another version. If it doesn't, stop and tell the user to switch (`asdf`/`nvm`).
3. If the user named specific packages or asked for patch/minor only, narrow everything below to that.

## 2. List what's outdated

Run the bundled script:

```sh
node .claude/skills/update-packages/scripts/outdated.mts
```

For each outdated package it prints the current version, the target, the bump (counting a `0.x` minor as major), and a note: `held`, a lookup failure, or a peer conflict that blocks the target:

- `needs <peer> <range>`: the target's own peer range excludes what will be installed.
- `<owner>@<version> wants <range>`: a direct dependency that stays put doesn't accept the target.

It checks direct dependencies only, so a transitive package's conflict first shows up as an `ERESOLVE` from `npm install` (step 4).

## 3. Plan the updates

Show the plan to the user before installing anything that takes real work:

- **Patch and minor:** one batch.
- **Majors:** one at a time (or one family at a time), each with its own install and check, so a failure points at one package.
- **Blocked or held:** not installed. They go in the summary with the reason.

Update **families together**, at matching versions:

- `react`, `react-dom`, `@types/react`, `@types/react-dom`
- `@tanstack/react-router`, `@tanstack/router-plugin`, `@tanstack/react-router-devtools`, `@tanstack/eslint-plugin-router`
- `vite`, `@vitejs/plugin-react`, `vitest`, `@vitest/ui`, and the Vite plugins, when Vite moves a major
- `@trpc/client`, `@trpc/server`, `@trpc/tanstack-react-query`
- `tailwindcss`, `@tailwindcss/vite`
- `eslint`, `@eslint/js`; on a new eslint major, check every plugin's `eslint` peer range first, `@ostermann/eslint-config` included
- `prettier`, `prettier-plugin-*`, `@ostermann/prettier-config`

For each major, read the changelog, release notes or migration guide first, then `grep` the repo for the affected APIs. If it needs a large or risky migration, ask the user whether to include it, or list it as deferred with what it would take. Be most careful with `@trpc/*`: the live auction runs on its subscriptions, and no test covers them.

Install only stable versions. Never move to a prerelease unless the user asks.

## 4. Install

```sh
npm install <name>@<version> <name>@<version> ...
```

`.npmrc` sets `save-exact=true`, so versions are pinned without `^`/`~`. After each install, check that `package.json` shows exact versions and that nothing held moved. On a peer conflict, drop the package that caused it (and list it as blocked) or add its family partner to the same install.

## 5. Audit

Run `npm audit fix`, then `npm audit`. Plain `fix` only, never `--force`, which can install breaking majors on its own. For each remaining advisory, say which package it's in, whether it's direct or transitive, and what would fix it. Don't add an `overrides` entry unless the user agrees to it.

## 6. Make the code changes

```sh
npm run ts:check
npm run fix
npm run lint
npm test
npm run build      # also regenerates src/client/router/codegen/routeTree.gen.ts
```

Fix failures in the code rather than suppressing them: no `// @ts-expect-error`, `eslint-disable` or `as any` to get a new version through. If a failure can't be fixed properly, revert that one package, record why in the summary, and keep the rest.

If the router plugin changed `src/client/router/codegen/routeTree.gen.ts`, stage it, but never edit it. When an update moves a library named in CLAUDE.md's "Stack" section to a new major, update CLAUDE.md to match.

## 7. Stage

Stage only what this update changed, with explicit paths (`git add <file> ...`), not `git add -A`. Then show `git diff --cached --stat`. Don't commit.

## 8. Report

End with a summary the user can paste into a commit message or PR:

```markdown
## Updated
| Package | From | To | Notes |
|---|---|---|---|

## Not updated
| Package | Latest | Why |
|---|---|---|

## Audit
`npm audit fix` resolved N advisories. Remaining: … (or "none").

## Code changes
- What changed for which package, and why.

## Checks
ts:check, lint, tests, build (with output for any failure)

## Check in the browser
- What a reviewer should click through, based on what changed.
```

Report results faithfully: if a check fails and you couldn't fix it, show the error and say what's left. List the pre-existing changes you left unstaged, if any.
