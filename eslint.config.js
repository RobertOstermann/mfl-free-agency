import { baseConfig } from "@ostermann/eslint-config";
import { reactConfig } from "@ostermann/eslint-config/react";
import { tailwindConfig } from "@ostermann/eslint-config/tailwind";
import { tanstackRouterConfig } from "@ostermann/eslint-config/tanstack-router";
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

/** Boolean attributes are written short (`disabled`), not `disabled={true}` */
const booleanAttributes = {
  selector: "JSXAttribute > JSXExpressionContainer > Literal[value=true]",
  message: "Leave out `={true}`: write the attribute on its own",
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
      // @ostermann
      // Boolean attributes are written short (`disabled`), not `disabled={true}`
      "@ostermann/jsx-boolean-value": "off",
      // typescript-eslint
      // Flags anything marked `@deprecated`, so upgrades don't hide behind it
      "@typescript-eslint/no-deprecated": "error",
      "@typescript-eslint/no-explicit-any": "error",
      // better-tailwindcss
      "better-tailwindcss/no-restricted-classes": [
        "error",
        { restrict: [hexClass] },
      ],
      "no-restricted-syntax": [
        "error",
        cnConditionalClasses,
        booleanAttributes,
      ],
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
  {
    files: ["src/client/components/shadcn/**/*"],
    rules: {
      "check-file/filename-naming-convention": "off",
      "no-restricted-syntax": "off",
      "react-refresh/only-export-components": "off",
      "@eslint-react/no-context-provider": "off",
      "@eslint-react/no-use-context": "off",
      "@eslint-react/use-state": "off",
    },
  },
);
