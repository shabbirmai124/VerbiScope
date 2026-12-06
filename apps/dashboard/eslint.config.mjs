import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const nextConfigPkg = require.resolve("eslint-config-next/package.json");
const nextRequire = createRequire(nextConfigPkg);

const tsParser = nextRequire("@typescript-eslint/parser");
const tsPlugin = nextRequire("@typescript-eslint/eslint-plugin");
const nextPlugin = nextRequire("@next/eslint-plugin-next");
const reactHooksPlugin = nextRequire("eslint-plugin-react-hooks");

const eslintConfig = [
  {
    ignores: [".next/**", "node_modules/**", "next-env.d.ts"],
  },
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      "@typescript-eslint": tsPlugin,
      "@next/next": nextPlugin,
      "react-hooks": reactHooksPlugin,
    },
    rules: {
      ...tsPlugin.configs.recommended.rules,
      ...reactHooksPlugin.configs.recommended.rules,
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs["core-web-vitals"].rules,
      "@next/next/no-img-element": "off",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
];

export default eslintConfig;
