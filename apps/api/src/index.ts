// apps/api/src/index.ts
import { createApp } from "./app.js";
import { env } from "./config/env.js";

const app = createApp();
const host = env.NODE_ENV === "production" ? "127.0.0.1" : "0.0.0.0";
app.listen(env.PORT, host, () => {
  console.log(`API listening on ${host}:${env.PORT}`);
});
