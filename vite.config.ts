import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  root: "web",
  plugins: [react()],
  clearScreen: false,
  server: { port: 1435, strictPort: true },
  build: { target: "es2022", outDir: "../dist", emptyOutDir: true },
});
