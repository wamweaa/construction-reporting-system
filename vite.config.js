import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Dev: the SPA runs on 5173 and proxies /api to the Flask backend on 5000.
// Production (Vercel): set VITE_API_BASE_URL to the backend's public URL (no proxy).
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { "/api": { target: "http://localhost:5000", changeOrigin: true } } },
});
