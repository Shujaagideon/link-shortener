import { httpRouter } from "convex/server";
import { registerRoutes } from "@the_shujaa/link-shortener";
import { components } from "./_generated/api";
import { authComponent, createAuth } from "./auth";

const http = httpRouter();

authComponent.registerRoutes(http, createAuth, { cors: true });

registerRoutes(http, components.linkShortener, {
  pathPrefix: "/r/",
});

export default http;

