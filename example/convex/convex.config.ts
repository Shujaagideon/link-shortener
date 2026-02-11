import { defineApp } from "convex/server";
import betterAuth from "@convex-dev/better-auth/convex.config";
import linkShortener from "@the_shujaa/link-shortener/convex.config.js";

const app = defineApp();
app.use(betterAuth);
app.use(linkShortener);

export default app;

