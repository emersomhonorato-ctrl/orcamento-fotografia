import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, "index.html"),
        // Site (fan page) servido em emersonhonoratoretratos.com.br
        site: path.resolve(__dirname, "site/index.html"),
        // Proposta de casamento: emersonhonoratoretratos.com.br/proposta-casamento
        propostaCasamento: path.resolve(__dirname, "site/proposta-casamento.html"),
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
