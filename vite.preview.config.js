// Local preview only (not committed): same config, API on :3010.
import { mergeConfig } from "vite";
import base from "./vite.config.js";
const api = { target: "http://localhost:3010", changeOrigin: true, secure: false };
export default mergeConfig(base, { server: { port: 5181, strictPort: true, proxy: { "/api": api, "/health": api } } });
