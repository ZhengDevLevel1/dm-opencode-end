import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

const vendorChunks: Array<[string, RegExp]> = [
  [
    "vendor-react",
    /[\\/]node_modules[\\/](?:react|react-dom|react-router|react-router-dom|scheduler|cookie|set-cookie-parser)[\\/]/,
  ],
  [
    "vendor-data",
    /[\\/]node_modules[\\/](?:@tanstack[\\/](?:react-query|query-core)|@hookform[\\/]resolvers|react-hook-form|zod|zustand)[\\/]/,
  ],
  [
    "vendor-motion",
    /[\\/]node_modules[\\/](?:framer-motion|motion-dom|motion-utils|tslib)[\\/]/,
  ],
  ["vendor-three", /[\\/]node_modules[\\/]three[\\/]/],
];

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          for (const [name, pattern] of vendorChunks) {
            if (pattern.test(id)) return name;
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:8080",
        changeOrigin: true,
        headers: {
          origin: "http://localhost:5173",
        },
      },
      "/flower-shop": {
        target: "http://localhost:9000",
        changeOrigin: true,
      },
    },
  },
});
