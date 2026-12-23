import { baseConfig } from "@ostermann/config/eslint";
import { reactConfig } from "@ostermann/config/eslint/react";
import { shadcnConfig } from "@ostermann/config/eslint/shadcn";
import { tailwindConfig } from "@ostermann/config/eslint/tailwind";
import { tanstackRouterConfig } from "@ostermann/config/eslint/tanstack-router";
import { defineConfig, globalIgnores } from "eslint/config";

/**
 * Colors come from the tokens in src/styles/tailwind.css, not one-off hex
 * values
 */
const hexClass = {
  pattern: "#[0-9a-fA-F]{3,8}(?![\\w-])",
  message:
    "Use a color token from src/styles/tailwind.css (such as bg-card or text-navy-200) instead of a hex value",
};

/** `cn("a", cond && "b")` becomes `cn("a", { b: cond })`. */
const cnConditionalClasses = {
  selector:
    'CallExpression[callee.name="cn"] > LogicalExpression[operator="&&"]',
  message:
    'Pass conditional classes to cn as an object: { "class": condition }, not condition && "class"',
};

export default defineConfig(
  globalIgnores([
    ".claude",
    "client",
    "dist",
    "node_modules",
    "server",
    "src/client/router/codegen",
    "src/prisma/codegen",
    "src/prisma/contract.d.ts",
    "src/prisma/contract.json",
    "src/types/global/env.d.ts",
  ]),
  {
    extends: [
      baseConfig,
      reactConfig,
      tanstackRouterConfig,
      tailwindConfig({ entryPoint: "src/styles/tailwind.css" }),
    ],
  },
  {
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      // typescript-eslint
      // Flags anything marked `@deprecated`, so upgrades don't hide behind it
      "@typescript-eslint/no-deprecated": "error",
      "@typescript-eslint/no-explicit-any": "error",
      // better-tailwindcss
      "better-tailwindcss/no-restricted-classes": [
        "error",
        { restrict: [hexClass] },
      ],
      "no-restricted-syntax": ["error", cnConditionalClasses],
    },
  },
  // Route files follow the router's naming (`+page`, `+layout`, `__root`)
  {
    files: ["src/main.tsx", "src/client/router/**/*"],
    rules: {
      "check-file/filename-naming-convention": "off",
    },
  },
  // Kept as shadcn writes them, so updates from its CLI stay easy to merge
  shadcnConfig,
);
