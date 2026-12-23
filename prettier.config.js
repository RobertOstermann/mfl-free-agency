import tailwindConfig from "@ostermann/config/prettier/tailwind";

/**
 * @type {import("prettier").Config &
 *   import("prettier-plugin-jsdoc").Options &
 *   import("prettier-plugin-tailwindcss").PluginOptions}
 */
const config = {
  ...tailwindConfig,
  tailwindStylesheet: "./src/styles/tailwind.css",
  tailwindAttributes: [
    "class",
    "className",
    "tw",
    "/.*className.*/",
    "/.*ClassName.*/",
  ],
};

export default config;
