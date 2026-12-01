import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ command }) => {
  let https;
  // Use the ASP.NET development certificate so local requests can use secure auth cookies.
  if (command === "serve") {
    // Re-export on startup so certificate renewal is picked up automatically.
    // node_modules is ignored by Git; private keys must never enter source control.
    const directory = fileURLToPath(
      new URL("./node_modules/.cache/indwell-https/", import.meta.url),
    );
    mkdirSync(directory, { recursive: true });
    const certificate = join(directory, "localhost.pem");
    try {
      execFileSync(
        "dotnet",
        [
          "dev-certs",
          "https",
          "--export-path",
          certificate,
          "--format",
          "Pem",
          "--no-password",
        ],
        { stdio: "pipe" },
      );
    } catch {
      throw new Error(
        "Unable to export the ASP.NET HTTPS development certificate. Run dotnet dev-certs https --trust, then restart Vite.",
      );
    }
    https = {
      cert: readFileSync(certificate),
      key: readFileSync(join(directory, "localhost.key")),
    };
  }

  return {
    plugins: [
      react(),
      VitePWA({
        registerType: "autoUpdate",

        includeAssets: ["favicon.ico", "apple-touch-icon.png"],

        manifest: {
          name: "Indwell",
          short_name: "Indwell",
          description: "Memorize. Reflect. Live.",
          theme_color: "#173B35",
          background_color: "#ECE7DD",
          display: "standalone",
          start_url: "/",
          scope: "/",

          icons: [
            {
              src: "/pwa-192x192.png",
              sizes: "192x192",
              type: "image/png",
            },
            {
              src: "/pwa-512x512.png",
              sizes: "512x512",
              type: "image/png",
            },
            {
              src: "/pwa-maskable-512x512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ],
        },

        workbox: {
          globPatterns: ["**/*.{js,css,html,svg,png,ico,woff2}"],

          // Serve the app shell for client routes and leave API traffic on the network.
          navigateFallback: "/index.html",

          navigateFallbackDenylist: [/^\/api\//],

          runtimeCaching: [],
        },
      }),
    ],
    server: {
      https,
      port: 5173,
      strictPort: true,
      proxy: {
        "/api": {
          target: "https://localhost:7277",
          changeOrigin: true,
          secure: false, // Local ASP.NET development certificate only.
        },
      },
    },
  };
});
