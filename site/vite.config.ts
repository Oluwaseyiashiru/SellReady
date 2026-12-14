import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

// The skill files live one folder up (repo root), so the site always ships
// the same prompt and references that are in the repo.
const repoRoot = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig({
  base: "./",
  server: { fs: { allow: [repoRoot] } },
  build: {
    target: "es2022",
    cssCodeSplit: true,
    sourcemap: false,
  },
});
