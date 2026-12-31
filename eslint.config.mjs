import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["app/**", "worker/**", "tests/**", "scripts/**", "*.{ts,mjs}"],
    rules: { curly: ["error", "all"] },
  },
  globalIgnores([
    "dist/**",
    ".vinext/**",
    ".wrangler/**",
    ".sites-runtime/**",
    "outputs/**",
    "promotional-video/**",
    "work/**",
  ]),
]);

export default eslintConfig;
