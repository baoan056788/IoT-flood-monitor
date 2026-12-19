import { defineConfig } from "vite";
const notificationProxy = {
  "/api/notifications": { target: "http://127.0.0.1:1881", changeOrigin: true },
};
const localProxy = process.env.IOT_LOCAL_DEMO === '1' ? {
  '/api': { target: 'http://127.0.0.1:8092' },
  '/mqtt': { target: 'ws://127.0.0.1:8092', ws: true },
} : notificationProxy;

export default defineConfig({
  plugins: process.env.IOT_LOCAL_DEMO === '1' ? [{
    name: 'iot-local-login',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url === '/login' || req.url === '/login/') req.url = '/login/index.html';
        next();
      });
    },
  }] : [],
  // These ports match the Node-RED allowlist for local Telegram administration.
  server: { host: "127.0.0.1", port: 5173, strictPort: true, proxy: localProxy },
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
