// Builds a single self-contained HTML demo of the app with sample data and no backend.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { fileURLToPath } from "node:url";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: here("."),
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: {
    alias: [
      { find: "next/link", replacement: here("./shims/next-link.tsx") },
      { find: "next/navigation", replacement: here("./shims/next-navigation.ts") },
      { find: "@/lib/supabase/client", replacement: here("./shims/supabase-client.ts") },
      { find: "@/lib/hard-navigate", replacement: here("./shims/hard-navigate.ts") },
      { find: /^@\//, replacement: here("../src/") },
    ],
  },
  build: { outDir: here("../demo-dist"), emptyOutDir: true },
});
