import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

// Keep the legacy script bridge synchronous. Emit fonts as same-origin files
// so that the existing CSP can continue to disallow data: fonts.
export default defineConfig({
  plugins: [react(), tailwind()],
  base: "/v9/",
  build: {
    outDir: "web/v9",
    emptyOutDir: true,
    assetsInlineLimit: 0,
    cssCodeSplit: false,
    rollupOptions: {
      input: "frontend/main.tsx",
      preserveEntrySignatures: "strict",
      output: {
        format: "iife",
        name: "Shiye",
        inlineDynamicImports: true,
        entryFileNames: "app.js",
        assetFileNames: (asset) =>
          asset.names.some((n) => n.endsWith(".css"))
            ? "app.css"
            : "[name]-[hash][extname]",
      },
    },
  },
});
