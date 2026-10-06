/**
 * @file ESLint flat config: the TypeScript side of the global engineering rules.
 * Enforces file and function size limits, typed errors, no console, no any, TSDoc
 * headers on modules and exports, magic-number discipline in lib, and Next.js rules.
 */
import js from "@eslint/js";
import nextPlugin from "@next/eslint-plugin-next";
import jsdoc from "eslint-plugin-jsdoc";
import reactHooks from "eslint-plugin-react-hooks";
import tsdoc from "eslint-plugin-tsdoc";
import tseslint from "typescript-eslint";

const MAX_FILE_LINES = 500;
const MAX_FUNCTION_LINES = 50;

const TS_FILES = ["**/*.ts", "**/*.tsx"];
const TEST_FILES = ["**/*.test.ts", "**/*.test.tsx", "**/__tests__/**", "e2e/**", "tests/**"];

export default tseslint.config(
  {
    ignores: [
      "node_modules/**",
      "**/node_modules/**",
      ".next/**",
      ".next-*/**",
      ".venv/**",
      ".dev/**",
      "data/**",
      "evals/**",
      "public/**",
      "media/out/**",
      "mcp/dist/**",
      "coverage/**",
      "next-env.d.ts",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  {
    files: TS_FILES,
    plugins: { jsdoc, tsdoc },
    rules: {
      "max-lines": ["error", { max: MAX_FILE_LINES }],
      "max-lines-per-function": [
        "error",
        { max: MAX_FUNCTION_LINES, skipBlankLines: true, skipComments: true },
      ],
      "no-console": "error",
      "@typescript-eslint/no-explicit-any": "error",
      "no-restricted-syntax": [
        "error",
        {
          selector: "ThrowStatement > NewExpression[callee.name='Error']",
          message: "Throw a typed DawaSaathiError subclass, not a bare Error.",
        },
      ],
      "jsdoc/require-file-overview": [
        "error",
        { tags: { file: { mustExist: true, preventDuplicates: true, initialCommentsOnly: true } } },
      ],
      // Every function declaration, class and method needs a doc comment (global rule),
      // plus exported arrow and function-expression constants. Inline callbacks are exempt.
      "jsdoc/require-jsdoc": [
        "error",
        {
          publicOnly: false,
          require: { FunctionDeclaration: true, ClassDeclaration: true, MethodDefinition: true },
          contexts: [
            "ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > ArrowFunctionExpression",
            "ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > FunctionExpression",
          ],
        },
      ],
      "tsdoc/syntax": "error",
    },
  },
  {
    // Magic-number discipline everywhere except tests; layout-only files are exempted below.
    files: TS_FILES,
    ignores: TEST_FILES,
    rules: {
      "no-magic-numbers": "off",
      "@typescript-eslint/no-magic-numbers": [
        "error",
        {
          ignore: [0, 1, -1, "0n", "1n"],
          ignoreEnums: true,
          ignoreReadonlyClassProperties: true,
          ignoreNumericLiteralTypes: true,
          ignoreTypeIndexes: true,
        },
      ],
    },
  },
  {
    // Layout and design data, not logic: demo and icon artwork coordinates, gallery
    // fixtures, the film scenes' pixel layout, and sound-synthesis parameters
    // (frequencies, envelopes). Every value is read in place.
    files: ["lib/demo/strip-svg.ts", "lib/demo/gallery.ts", "media/src/scenes/**/*.tsx", "media/src/clips/**/*.tsx", "media/src/components/**/*.tsx", "media/src/Root.tsx", "media/audio/dsp.ts", "scripts/render-icons.ts"],
    rules: { "@typescript-eslint/no-magic-numbers": "off" },
  },
  {
    // Registered globally so `next build` detects the Next.js plugin; its rules apply to app code.
    plugins: { "@next/next": nextPlugin },
  },
  {
    files: ["app/**/*.tsx", "components/**/*.tsx", "app/**/*.ts"],
    plugins: { "react-hooks": reactHooks },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs["core-web-vitals"].rules,
      ...reactHooks.configs.flat.recommended.rules,
    },
  },
  {
    files: ["**/*.mjs", "**/*.js", "**/*.cjs"],
    ...tseslint.configs.disableTypeChecked,
  },
);
