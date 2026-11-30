import { defineConfig } from "vite";

// three.js is the heavy part, so it gets its own chunk: the terminal loads and
// works first, and the 3D city streams in behind it.
export default defineConfig({
  build: {
    target: "es2022",
    cssCodeSplit: false,
    // three.js is one deliberate lazy chunk; the warning is about first loads.
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/three")) return "three";
          return undefined;
        },
      },
    },
  },
});
