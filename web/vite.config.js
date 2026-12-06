import { defineConfig } from "vite";
const notificationProxy = {
  "/api/notifications": { target: "http://127.0.0.1:1881", changeOrigin: true },
};

export default defineConfig({
  // These ports match the Node-RED allowlist for local Telegram administration.
  server: { host: "127.0.0.1", port: 5173, strictPort: true, proxy: notificationProxy },
  preview: { host: "127.0.0.1", port: 4173, strictPort: true, proxy: notificationProxy },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/three")) return "three";
          if (id.includes("node_modules/mqtt")) return "mqtt";
        },
      },
    },
  },
});
