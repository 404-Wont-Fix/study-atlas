import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwind()],
  build: {
    outDir: "dist",
    cssCodeSplit: false,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: "ui/index.tsx",
      preserveEntrySignatures: "strict",
      output: {
        format: "iife",
        name: "Atlas",
        inlineDynamicImports: true,
        entryFileNames: "assets/studio.js",
        assetFileNames: (a) =>
          a.names.some((x) => x.endsWith(".css"))
            ? "assets/matsu.css"
            : "assets/[name]-[hash][extname]",
      },
    },
  },
});
