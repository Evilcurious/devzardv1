import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { adminApiPlugin } from "./server/vite-plugin";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), adminApiPlugin(), viteSingleFile()],
  appType: "spa",
  // The sandbox preview is proxied under *.e2b.app; allow that host so the
  // dev server does not reject the proxied request.
  server: { allowedHosts: [".e2b.app", "localhost"] },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});

