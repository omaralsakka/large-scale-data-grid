import eslintJs from "@eslint/js";
import { createTypeScriptImportResolver } from "eslint-import-resolver-typescript";
import { defineConfig } from "eslint/config";
import { flatConfigs as importFlatConfigs } from "eslint-plugin-import-x";
import reactHooks from "eslint-plugin-react-hooks";
import { reactRefresh } from "eslint-plugin-react-refresh";
import globals from "globals";
import { configs as tsConfigs } from "typescript-eslint";

/** Raw font size / weight / line-height / tracking utilities. The web app uses text-<role> tokens. */
const RAW_TYPE_CLASS =
  "/(^|\\s|:)(text-\\[\\d|text-(xs|sm|base|lg|[2-9]?xl)(\\s|$)|font-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)(\\s|$)|leading-|tracking-)/";

const RAW_TYPE_MESSAGE =
  "Use a text-<role> token (text-label, text-caption, …) from src/styles/globals.css instead of raw font size, weight, leading or tracking classes.";

export default defineConfig(
  { ignores: ["**/node_modules/**", "**/dist/**", "**/coverage/**"] },
  eslintJs.configs.recommended,
  tsConfigs.recommendedTypeChecked,
  importFlatConfigs.recommended,
  importFlatConfigs.typescript,
  {
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.node },
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    settings: {
      "import-x/resolver-next": [createTypeScriptImportResolver({ alwaysTryTypes: true })],
    },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { args: "all", caughtErrors: "all", ignoreRestSiblings: true },
      ],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "id-length": [
        "error",
        { min: 3, properties: "never", exceptions: ["id", "db", "sql", "cn"] },
      ],
      "func-style": ["error", "expression"],
      "import-x/no-default-export": "error",
      "import-x/no-cycle": "error",
      "import-x/no-relative-packages": "error",
      "import-x/no-self-import": "error",
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/apps/**", "**/packages/**"],
              message: "Import workspace packages by name (e.g. `contracts`), never by path.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/apps/**", "**/packages/**"],
              message: "Import workspace packages by name (e.g. `contracts`), never by path.",
            },
            {
              group: ["db", "query", "testkit", "grid-api", "write-api", "projector"],
              message: "The web app talks to the backend over HTTP and WebSocket only.",
            },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: `JSXAttribute[name.name='className'] Literal[value=${RAW_TYPE_CLASS}]`,
          message: RAW_TYPE_MESSAGE,
        },
        {
          selector: `JSXAttribute[name.name='className'] TemplateElement[value.raw=${RAW_TYPE_CLASS}]`,
          message: RAW_TYPE_MESSAGE,
        },
      ],
    },
  },
  {
    files: [
      "*.config.{js,ts}",
      "eslint.config.js",
      "prettier.config.js",
      "**/vite.config.ts",
      "**/vitest.config.ts",
    ],
    rules: { "import-x/no-default-export": "off" },
  },
  { files: ["**/*.js"], extends: [tsConfigs.disableTypeChecked] },
);
