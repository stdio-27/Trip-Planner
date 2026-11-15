import { composeApp } from "./composition.js";
import { createMiddleware, reportRequestError } from "./middleware.js";
import { createPlanningRouter } from "./routes/planning.js";
import { createJourneyRouter } from "./journeys/routes.js";
import { createPlacesRouter } from "./geo/routes.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import compression from "compression";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distPath = path.resolve(__dirname, "../dist");
export function createApp(options = {}) {
  const app = express();
  const frontendPath = options.distPath ?? distPath;
  if ((options.env ?? process.env).NODE_ENV === "production") {
    app.set("trust proxy", 1);
  }
  const { planLimiter, lookupLimiter, otherApiLimiter, jsonBody, noQuery } =
    createMiddleware();
  const {
    plan,
    places: placeDependencies,
    getJourneys,
    mode,
    providers = [],
  } = options.dependencies ?? composeApp(options);
  app.disable("x-powered-by");
  // Apply one compression policy to both API and frontend responses.
  app.use(compression());
  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app.get("/docs/DATA_SOURCES.md", (_req, res) => {
    res
      .type("text/markdown")
      .sendFile(path.resolve(__dirname, "../docs/DATA_SOURCES.md"));
  });

  app.use("/api/geo", lookupLimiter);
  app.use("/api/hubs", lookupLimiter);
  app.use("/api", createPlacesRouter(placeDependencies));
  app.use(
    "/api",
    createJourneyRouter({
      limiter: planLimiter,
      jsonBody,
      noQuery,
      getJourneys,
    }),
  );
  app.use(
    "/api",
    createPlanningRouter({ plan, planLimiter, noQuery, jsonBody }),
  );
  app.get("/api/health", otherApiLimiter, noQuery, (_req, res) => {
    res.json({ ok: true, mode: mode, providers });
  });

  // Unknown /api routes return 404 JSON
  app.all(["/api", "/api/*"], otherApiLimiter, (_req, res) => {
    res.status(404).json({ error: "API route not found." });
  });

  // Keep static files behind API routing, including API-shaped files in dist.
  app.use(express.static(frontendPath, {
    setHeaders(res, filePath) {
      if (path.basename(filePath) === "index.html") {
        res.setHeader("Cache-Control", "no-cache");
      } else if (/[/\\]assets[/\\].+-[\w-]{8,}\.[\w]+$/.test(filePath)) {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      }
    },
  }));

  // Non-/api GET requests fallback to index.html in production if dist exists
  app.use((req, res, next) => {
    if (req.method === "GET" && !req.path.startsWith("/api")) {
      const indexPath = path.join(frontendPath, "index.html");
      if (fs.existsSync(indexPath)) {
        res.setHeader("Cache-Control", "no-cache");
        res.sendFile(indexPath);
        return;
      }
    }
    next();
  });

  app.get("/", (req, res) => {
    res.send(
      "Trip Planner API is running. Access the frontend at http://localhost:5173",
    );
  });

  app.use(reportRequestError);
  return app;
}
