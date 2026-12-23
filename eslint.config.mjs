import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    ".experience-test-build/**",
    ".jd-fit-test-build/**",
    ".agent-test-build/**",
    ".rag-eval-test-build/**",
    ".pipeline-explainer-test-build/**",
    // Local eval output and scratch: run directories, worktrees, walkthrough scripts.
    ".rag-eval/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
