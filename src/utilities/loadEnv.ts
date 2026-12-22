import { config as loadEnv } from "dotenv";
import path from "node:path";

/** What `.env` holds for a secret, which must never be used as its value */
const PLACEHOLDER = "REPLACE_IN_ENV_LOCAL_FILE";

/**
 * Load environment variables from `.env.local` and `.env`.
 *
 * `.env.local` is loaded first so that its values take precedence over values
 * defined in `.env`. Existing environment variables are not overwritten by
 * subsequent files. A secret that still has its placeholder counts as not set.
 *
 * @param root - The project root containing the environment files.
 */
export function loadEnvironment(root = process.cwd()) {
  loadEnv({
    path: [path.resolve(root, ".env.local"), path.resolve(root, ".env")],
    quiet: true,
  });

  for (const [name, value] of Object.entries(process.env)) {
    if (value === PLACEHOLDER) delete process.env[name];
  }
}
