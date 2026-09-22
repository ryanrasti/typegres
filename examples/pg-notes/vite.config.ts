import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import swc from "unplugin-swc";

const root = path.dirname(fileURLToPath(import.meta.url));

// Typegres uses TC39 decorators for its RPC exposure boundary. The same SWC
// pass handles TSX so development and production use an identical transform.
const typescript = swc.vite({
  include: /\.[jt]sx?$/,
  jsc: {
    target: "es2022",
    parser: { syntax: "typescript", tsx: true, decorators: true },
    transform: {
      decoratorVersion: "2022-03",
      react: { runtime: "automatic" },
    },
  },
});

export default defineConfig({
  plugins: [typescript],
  optimizeDeps: { exclude: ["@electric-sql/pglite"] },
  server: { fs: { allow: [path.resolve(root, "../..")] } },
});
