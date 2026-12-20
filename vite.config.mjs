import { player } from "./local/player.mjs";
const install = (server) => {
  server.middlewares.use(player());
};
const config = { host: "127.0.0.1", cors: false, strictPort: true };
export default {
  base: "./",
  server: { ...config, port: 5186 },
  preview: { ...config, port: 4186 },
  plugins: [
    {
      name: "personal-library",
      configureServer: install,
      configurePreviewServer: install,
    },
  ],
};
