// -----------------------------------------------------------------------------
//
// File: src/index.js
// Disclaimer: "PlayFab Catalog Service Bedrock" by SpindexGFX is an independent project.
// It is not affiliated with, endorsed by, sponsored by, or otherwise connected to Mojang AB,
// Microsoft Corporation, or any of their subsidiaries or affiliates.
// No partnership, approval, or official relationship with Mojang AB or Microsoft is implied.
//
// All names, logos, brands, trademarks, service marks, and registered trademarks are the
// property of their respective owners and are used strictly for identification/reference only.
// This project does not claim ownership of third-party IP and provides no license to use it.
//
// -----------------------------------------------------------------------------

require("dotenv").config();
const express = require("express");
const compression = require("compression");
const {setErrorHeaders} = require("./utils/retryAfter");
const {withVerifiedCatalogPages} = require("./utils/catalogReadContext");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const helmet = require("helmet");
const winston = require("winston");
const logger = require("./config/logger");
const requestLogger = require("./middleware/requestLogger");
const titlesRoutes = require("./routes/titles");
const creatorsRoutes = require("./routes/creators");
const sessionRoutes = require("./routes/session");
const versionRoutes = require("./routes/version");
const rateLimit = require("express-rate-limit");

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 1000,
    standardHeaders: true,
    legacyHeaders: false,
});
const mpAll = require("./routes/marketplace/all");
const mpCreatorPages = require("./routes/marketplace/creator-pages");
const mpLatest = require("./routes/marketplace/latest");
const mpSearch = require("./routes/marketplace/search");
const mpPopular = require("./routes/marketplace/popular");
const mpTag = require("./routes/marketplace/tag");
const mpFree = require("./routes/marketplace/free");
const mpAvailability = require("./routes/marketplace/availability");
const mpDetails = require("./routes/marketplace/details");
const mpFriendly = require("./routes/marketplace/friendly");
const mpResolve = require("./routes/marketplace/resolve");
const mpSummary = require("./routes/marketplace/summary");
const mpCompare = require("./routes/marketplace/compare");
const mpFeaturedServers = require("./routes/marketplace/featured-servers");
const mpFeaturedPersona = require("./routes/marketplace/featured-persona");
const mpMcToken = require("./routes/marketplace/mc-token");
const mpSales = require("./routes/marketplace/sales");
const mpDevComparison = require("./routes/marketplace/dev-comparison");
const {devComparisonService} = require("./services/devComparisonService");
const mpSearchAdvanced = require("./routes/marketplace/search-advanced");
const mpRecommendations = require("./routes/marketplace/recommendations");
const mpStats = require("./routes/marketplace/stats");
const mpSubscriptions = require("./routes/marketplace/subscriptions");
const healthRoutes = require("./routes/health");
const eventsRoutes = require("./routes/events");
const {getConfiguredCorsOrigins, normalizeOrigin} = require("./utils/corsOrigins");
const webhookRoutes = require("./routes/webhooks");
const chalkImport = require("chalk");
const chalk = chalkImport.default || chalkImport;
const swaggerUi = require("swagger-ui-express");
const {getOpenApiSpec} = require("./config/swagger");
const OpenApiValidator = require("express-openapi-validator");
const NodeCache = require("node-cache");
const {salesWatcher} = require("./services/salesWatcher");
const {itemWatcher} = require("./services/itemWatcher");
const {contentUpdateWatcher} = require("./services/contentUpdateWatcher");
const {subscriptionWatcher} = require("./services/subscriptionWatcher");
const {priceWatcher} = require("./services/priceWatcher");
const {trendingWatcher} = require("./services/trendingWatcher");
const {creatorPartnerWatcher} = require("./services/creatorPartnerWatcher");
const {featuredContentWatcher} = require("./services/featuredContentWatcher");
const {initSseHub} = require("./services/sseHub");
const {initWebhookDispatcher} = require("./services/webhookDispatcher");
const {eventBus} = require("./services/eventBus");
const {createAbuseLimiter, createRateLimiter, createOptionalRateLimiter} = require("./config/rateLimiter");
const {createCatalogBridgeRouter} = require("./routes/catalogBridge");
const {versionUpdateService} = require("./services/versionUpdateService");
const {validateRuntimeConfig} = require("./config/runtimeValidation");
const {requiresAdminForSensitiveFields, sensitiveCatalogFieldsEnabled} = require("./utils/catalogSanitizer");

const artLines = [
    " __                 ___       __      __       ___            __   __           __",
    "|__) |     /\\  \\ / |__   /\\  |__)    /  \\  /\\   |   /\\  |    /  \\ / _`     /\\  |__) |",
    "|    |___ /~~\\  |  |    /~~\\ |__)    \\__, /~~\\  |  /~~\\ |___ \\__/ \\__>    /~~\\ |    |",
];
const separatorLine = "───────────────────────────────────────────────────────────────────────────────";
const attributionLine = {
    prefix: "By ",
    name: "SpindexGFX",
    middle: " and ",
    contributors: "contributors",
    suffix: ".",
};
const disclaimerLine = "This project is not affiliated with Mojang or Microsoft.";
const repoLine = "Repository: https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock";

function buildBanner(versionStatus = null) {
    const orange = chalk.hex("#ff8c00");
    const darkGray = chalk.hex("#4a4a4a");
    const lightGray = chalk.hex("#d3d3d3");
    const yellow = chalk.hex("#ffd700");
    const art = artLines.map((line) => orange(line)).join("\n");
    const attribution = [
        lightGray(attributionLine.prefix),
        yellow(attributionLine.name),
        lightGray(attributionLine.middle),
        yellow(attributionLine.contributors),
        lightGray(attributionLine.suffix),
    ].join("");
    const lines = [
        art,
        "",
        darkGray(separatorLine),
    ];
    if (versionStatus) {
        lines.push("", formatVersionCheck(versionStatus), "");
    }
    lines.push(
        attribution,
        lightGray(disclaimerLine),
        lightGray(repoLine)
    );
    return lines.join("\n");
}

const app = express();

(function configureTrustProxy() {
    const val = process.env.TRUST_PROXY;
    if (typeof val === "undefined") app.set("trust proxy", 1); else if (/^\d+$/.test(val)) app.set("trust proxy", parseInt(val, 10)); else if (val === "true" || val === "false") app.set("trust proxy", val === "true"); else app.set("trust proxy", val.split(",").map((s) => s.trim()).filter(Boolean));
})();

const port = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;
const runtimeConfigErrors = validateRuntimeConfig(process.env);
if (runtimeConfigErrors.length) {
    console.error("");
    console.error(chalk.bgRed.white.bold(" SETUP REQUIRED "));
    for (const message of runtimeConfigErrors) console.error(chalk.red(message));
    console.error(chalk.red("Run `npm run setup` to generate a valid .env and initial data files."));
    console.error("");
    process.exit(1);
}

app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            fontSrc: ["'self'", "https:", "data:"],
            imgSrc: ["'self'", "data:", "https:"],
            scriptSrc: ["'self'", "'unsafe-inline'"],
            styleSrc: ["'self'", "https:", "'unsafe-inline'"],
            upgradeInsecureRequests: null
        }
    },
    crossOriginResourcePolicy: {policy: "cross-origin"}
}));

const allowed = new Set(getConfiguredCorsOrigins());

app.use(cors({
    origin: (origin, callback) => {
        if (!allowed.size) return callback(null, false);
        if (!origin) return callback(null, true);
        return callback(null, allowed.has(normalizeOrigin(origin)));
    },
    credentials: false,
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type", "If-None-Match"],
}));

app.use((req, _res, next) => {
    req.id = req.headers["x-request-id"] || Math.random().toString(36).slice(2, 10);
    next();
});

if ((process.env.LOG_LEVEL || "info").toLowerCase() === "debug" || (logger.level || "") === "debug" || winston.level === "debug") {
    app.use(requestLogger);
}

app.use(createAbuseLimiter({windowMs: 60 * 1000, max: 5000}));

const openapi = getOpenApiSpec();
app.get("/openapi.json", (_, res) => res.json(openapi));

if (process.env.ENABLE_DOCS === "true") {
    app.use("/docs", swaggerUi.serve, swaggerUi.setup(openapi, {explorer: true}));
}

function readBoolEnv(key, def = false) {
    const raw = process.env[key];
    if (typeof raw === "undefined" || raw === null || raw === "") return def;
    return /^(1|true|yes|on)$/i.test(String(raw));
}

function formatVersionCheck(status) {
    const heading = chalk.bgCyan.black.bold(" VERSION CHECK ");
    const dim = chalk.hex("#8a8f98");
    const repo = status.repository?.fullName || "unknown";
    const current = status.update?.current || status.local?.version || "unknown";
    const latest = status.update?.latest || status.remote?.latest?.version || "unknown";
    const source = status.remote?.source || "unknown";
    const remoteStatus = status.remote?.status || "unknown";
    const releaseUrl = status.remote?.latest?.url;
    const versionSource = status.local?.versionSource === "git_tag" ? "git tag" : "package.json";
    const localCommit = status.local?.git?.shortCommit;
    const localBranch = status.local?.git?.branch || status.local?.git?.tag || "detached";
    const remoteCommit = status.remote?.latest?.commit?.shortSha;
    const cacheTtl = status.remote?.cache?.ttlMs ? `${Math.round(status.remote.cache.ttlMs / 1000)}s cache` : "cache disabled";
    const row = (label, value) => `${dim(String(label).padStart(10, " "))}  ${value}`;
    const versionMeta = status.update?.reason === "local_commit_matches_latest_remote_ref" ? "commit match" : versionSource;
    const latestMeta = `GitHub ${source}, ${remoteStatus}, ${cacheTtl}`;
    const versionRow = (currentColor, latestColor) => row("Version", [
        chalk.cyan("Current"),
        currentColor(current),
        dim(`(${versionMeta})`),
        dim("->"),
        chalk.cyan("Latest"),
        latestColor(latest),
        dim(`(${latestMeta})`)
    ].join(" "));
    const commitRow = () => {
        const left = [
            chalk.cyan("Local"),
            localCommit ? chalk.white(localCommit) : chalk.gray("unknown"),
            dim(`on ${localBranch}`)
        ].join(" ");
        const right = remoteCommit
            ? ` ${dim("->")} ${chalk.cyan("Remote")} ${chalk.white(remoteCommit)} ${dim("latest ref")}`
            : "";
        return row("Commit", `${left}${right}`);
    };

    if (status.update?.status === "outdated") {
        return [
            `${heading} ${chalk.yellow.bold("Update available")}`,
            versionRow(chalk.white, chalk.green.bold),
            commitRow(),
            row("Repo", chalk.white(repo)),
            releaseUrl ? row("Release", chalk.cyan(releaseUrl)) : null
        ].filter(Boolean).join("\n");
    }

    if (status.update?.status === "current") {
        return [
            `${heading} ${chalk.green.bold("Up to date")}`,
            versionRow(chalk.green.bold, chalk.white),
            commitRow(),
            row("Repo", chalk.white(repo))
        ].join("\n");
    }

    if (status.update?.status === "ahead") {
        return [
            `${heading} ${chalk.blue.bold("Local version is ahead")}`,
            versionRow(chalk.blue.bold, chalk.white),
            commitRow(),
            row("Repo", chalk.white(repo))
        ].filter(Boolean).join("\n");
    }

    if (status.update?.status === "disabled") {
        return `${heading} ${chalk.gray("Update check disabled")}`;
    }

    const reason = status.update?.reason || status.remote?.error?.message || "remote unavailable";
    return [
        `${heading} ${chalk.yellow.bold("Update status unknown")}`,
        versionRow(chalk.white, chalk.white),
        commitRow(),
        row("Repo", chalk.white(repo)),
        row("Reason", chalk.yellow(reason))
    ].join("\n");
}

async function getStartupVersionStatus() {
    if (!readBoolEnv("UPDATE_CHECK_STARTUP_LOG", true)) return null;

    try {
        const local = versionUpdateService.getLocalVersionInfo();
        const includePrerelease = local.version.includes("-preview.") ||
            (local.versionSource === "package" && local.git.branch === "preview");
        return await versionUpdateService.getVersionStatus({source: "auto", includePrerelease});
    } catch (err) {
        const message = err && err.message ? err.message : "unknown error";
        logger.warn(`Version check failed at startup: ${message}`);
        return null;
    }
}

app.get("/", (_req, res) => res.json({ok: true, name: "View Marketplace API"}));

const catalogBridgeRouter = createCatalogBridgeRouter();
if (catalogBridgeRouter) {
    app.use(catalogBridgeRouter);
}

const loginLimiter = createRateLimiter("LOGIN", {windowMs: 15 * 60 * 1000, max: 20});
const marketplaceLimiter = createOptionalRateLimiter("MARKETPLACE", {windowMs: 60 * 60 * 1000, max: 2000});
const adminLimiter = createOptionalRateLimiter("ADMIN", {windowMs: 60 * 60 * 1000, max: 1000});
const healthLimiter = createOptionalRateLimiter("HEALTH", {windowMs: 5 * 60 * 1000, max: 500});
const versionLimiter = createOptionalRateLimiter("VERSION", {windowMs: 5 * 60 * 1000, max: 200});

app.post(["/login", "/login/"], loginLimiter, express.json({limit: "100kb"}), (req, res) => {
    const {username, password} = req.body || {};
    const isAdmin = username === process.env.ADMIN_USER && password === process.env.ADMIN_PASS;
    if (!isAdmin) return res.status(401).json({error: "Invalid username or password"});
    const token = jwt.sign({sub: username, role: "admin"}, JWT_SECRET, {expiresIn: "1h"});
    res.json({token});
});

const jwtCache = new NodeCache({stdTTL: 0, checkperiod: 120, useClones: false});
const isDocs = (p) => p === "/docs" || p.startsWith("/docs/");
const pathIs = (reqPath, probe) => reqPath === probe || reqPath === `${probe}/`;

function enforceSensitiveFieldRole(req, res, user) {
    if (!requiresAdminForSensitiveFields(req.originalUrl, process.env) || user?.role === "admin") return true;
    res.status(403).json({
        error: {
            type: "forbidden",
            message: "Sensitive data compatibility mode requires an admin token.",
            traceId: req.headers["x-request-id"] || req.id
        }
    });
    return false;
}

function enforceAuth(req, res, next) {
    if (req.method === "OPTIONS") return next();
    if (req.path === "/openapi.json" && req.method === "GET") return next();
    if (isDocs(req.path)) return next();
    if (pathIs(req.path, "/login") && req.method === "POST") return next();

    const header = req.headers["authorization"];
    if (!header || !header.startsWith("Bearer ")) {
        return res.status(401).json({
            error: {
                type: "unauthorized", message: "Unauthorized", traceId: req.headers["x-request-id"] || req.id,
            },
        });
    }

    const token = header.slice(7);
    const cached = jwtCache.get(token);
    if (cached) {
        req.user = cached;
        if (!enforceSensitiveFieldRole(req, res, cached)) return;
        return next();
    }

    try {
        const payload = jwt.verify(token, JWT_SECRET);
        req.user = payload;
        if (!enforceSensitiveFieldRole(req, res, payload)) return;
        const nowSec = Math.floor(Date.now() / 1000);
        const ttl = typeof payload.exp === "number" ? Math.max(1, payload.exp - nowSec) : 300;
        jwtCache.set(token, payload, ttl);
        return next();
    } catch {
        return res.status(403).json({
            error: {
                type: "forbidden", message: "Invalid token", traceId: req.headers["x-request-id"] || req.id,
            },
        });
    }
}

function enforceSensitiveMarketplaceAuth(req, res, next) {
    if (!sensitiveCatalogFieldsEnabled()) return next();
    return enforceAuth(req, res, next);
}

app.use(compression({
    threshold: 1024,
    level: 4,
    filter: (req, res) => {
        const contentType = String(res.getHeader("Content-Type") || "").toLowerCase();
        const accept = String(req.headers.accept || "").toLowerCase();
        if (req.path.startsWith("/events") || accept.includes("text/event-stream") || contentType.includes("text/event-stream")) return false;
        return compression.filter(req, res);
    }
}));
app.use(express.json({limit: "200kb"}));

function requireRole(role) {
    return (req, _res, next) => {
        if (!req.user) {
            const err = new Error("Unauthorized");
            err.status = 401;
            throw err;
        }
        if (req.user.role !== role) {
            const err = new Error("Forbidden");
            err.status = 403;
            throw err;
        }
        next();
    };
}


app.use("/marketplace", require("./routes/marketplace/catalog-index").createCatalogIndexRouter(undefined,
    createOptionalRateLimiter("CATALOG_INDEX", {windowMs: 60 * 1000, max: 6000})));

if (process.env.VALIDATE_REQUESTS === "true") {
    function bearerAuthHandler(req) {
        const authHeader = req.headers["authorization"];
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            const err = new Error("Unauthorized");
            err.status = 401;
            throw err;
        }
        const token = authHeader.slice(7);
        const cached = jwtCache.get(token);
        if (cached) {
            req.user = cached;
            return true;
        }
        try {
            const payload = jwt.verify(token, JWT_SECRET);
            req.user = payload;
            const nowSec = Math.floor(Date.now() / 1000);
            const ttl = typeof payload.exp === "number" ? Math.max(1, payload.exp - nowSec) : 300;
            jwtCache.set(token, payload, ttl);
            return true;
        } catch {
            const err = new Error("Invalid token");
            err.status = 403;
            throw err;
        }
    }

    app.use(OpenApiValidator.middleware({
        apiSpec: openapi,
        validateRequests: true,
        validateResponses: process.env.VALIDATE_RESPONSES === "true",
        validateSecurity: {handlers: {BearerAuth: bearerAuthHandler}},
    }));
}

function cacheHeaders(seconds = 60, smax = 300) {
    return (req, res, next) => {
        if (String(req.headers.accept || "").toLowerCase().includes("text/event-stream")) return next();
        res.setHeader("Cache-Control", `public, max-age=${seconds}, s-maxage=${smax}, stale-while-revalidate=600`);
        next();
    };
}

app.use("/session", enforceAuth, requireRole("admin"), adminLimiter, sessionRoutes);

app.use("/titles", enforceAuth, adminLimiter, titlesRoutes);
app.use("/creators", enforceAuth, adminLimiter, creatorsRoutes);

app.use("/marketplace", enforceAuth, authLimiter, marketplaceLimiter, (_req, _res, next) => withVerifiedCatalogPages(next));

app.use("/marketplace/all", cacheHeaders(60, 300), mpAll);
app.use("/marketplace/creator-pages", cacheHeaders(60, 300), mpCreatorPages);
app.use("/marketplace/latest", cacheHeaders(30, 180), mpLatest);
app.use("/marketplace/search", cacheHeaders(30, 180), mpSearch);
app.use("/marketplace/popular", cacheHeaders(45, 240), mpPopular);
app.use("/marketplace/tag", cacheHeaders(60, 300), mpTag);
app.use("/marketplace", cacheHeaders(60, 300), mpSubscriptions);
app.use("/marketplace/free", cacheHeaders(60, 300), mpFree);
app.use("/marketplace/availability", cacheHeaders(60, 300), mpAvailability);
app.use("/marketplace/details", cacheHeaders(120, 600), mpDetails);
app.use("/marketplace/friendly", cacheHeaders(120, 600), mpFriendly);
app.use("/marketplace/summary", cacheHeaders(120, 600), mpSummary);
app.use("/marketplace/resolve", cacheHeaders(60, 300), mpResolve);
app.use("/marketplace/compare", cacheHeaders(60, 300), mpCompare);
app.use("/marketplace/featured-servers", cacheHeaders(300, 1200), mpFeaturedServers);
app.use("/marketplace/featured-content", cacheHeaders(300, 1200), mpFeaturedPersona);
app.use("/marketplace/mc-token", enforceSensitiveMarketplaceAuth, cacheHeaders(60, 300), mpMcToken);
app.use("/marketplace/sales", cacheHeaders(60, 300), mpSales);
app.use("/marketplace/dev-comparison", cacheHeaders(30, 180), mpDevComparison);
app.use("/marketplace/search/advanced", cacheHeaders(60, 300), mpSearchAdvanced);
app.use("/marketplace/recommendations", cacheHeaders(60, 300), mpRecommendations);
app.use("/marketplace", cacheHeaders(60, 300), mpStats);

app.use("/events", enforceAuth, authLimiter, marketplaceLimiter, eventsRoutes);
app.use("/webhooks", enforceAuth, authLimiter, requireRole("admin"), adminLimiter, webhookRoutes);

app.use("/health", enforceAuth, authLimiter, healthLimiter, cacheHeaders(5, 5), healthRoutes);
app.use("/version", enforceAuth, authLimiter, versionLimiter, versionRoutes);

app.use((req, res) => {
    setErrorHeaders(res);
    res.status(404).json({error: "Route not found."});
});

app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    setErrorHeaders(res, err);

    const status = err.status || 500;
    const traceId = req.headers["x-request-id"] || req.id;
    if (status >= 500) logger.error(err.stack || err.message);

    const payload = {
        error: {
            type: status === 400 ? "bad_request" : status === 401 ? "unauthorized" : status === 403 ? "forbidden" : status === 404 ? "not_found" : "internal_error",
            message: status >= 500 && process.env.NODE_ENV === "production" ? "Internal server error." : err.publicMessage || err.message || "Error",
            details: Array.isArray(err.errors) ? err.errors : undefined,
            traceId,
        },
    };

    res.status(status).json(payload);
});

app.listen(port, async () => {
    const startupVersionStatus = await getStartupVersionStatus();
    console.log(buildBanner(startupVersionStatus));
    logger.info(`API running at http://localhost:${port}`);
    if (catalogBridgeRouter) {
        logger.info("Catalog bridge enabled: /api/security/csrf, /api/security/catalog-handshake, /api/catalog/proxy, /api/catalog/secure");
    }
    initSseHub(eventBus);
    initWebhookDispatcher(eventBus);
    if (process.env.ENABLE_DEV_COMPARISON_WATCHER !== "false") {
        devComparisonService.start(eventBus);
        logger.info("Development comparison watcher started");
    }
    require("./services/catalogIndexStore").startCatalogIndexSync(logger);

    if (process.env.ENABLE_SALES_WATCHER === "true") {
        salesWatcher.start(eventBus);
        logger.info("Sales watcher started");
    }
    if (process.env.ENABLE_ITEM_WATCHER === "true") {
        itemWatcher.start(eventBus);
        logger.info("Item watcher started");
    }
    const contentUpdateWatcherEnabled = process.env.ENABLE_CONTENT_UPDATE_WATCHER == null
        ? process.env.ENABLE_ITEM_WATCHER === "true"
        : process.env.ENABLE_CONTENT_UPDATE_WATCHER === "true";
    if (contentUpdateWatcherEnabled) {
        contentUpdateWatcher.start(eventBus);
        logger.info("Content update watcher started");
    }
    if (process.env.ENABLE_SUBSCRIPTION_WATCHER === "true") {
        subscriptionWatcher.start(eventBus);
        logger.info("Subscription watcher started");
    }
    if (process.env.ENABLE_PRICE_WATCHER === "true") {
        priceWatcher.start(eventBus);
        logger.info("Price watcher started");
    }
    if (process.env.ENABLE_TRENDING_WATCHER === "true") {
        trendingWatcher.start(eventBus);
        logger.info("Trending watcher started");
    }
    if (process.env.ENABLE_CREATOR_PARTNER_WATCHER === "true") {
        creatorPartnerWatcher.start(eventBus);
        logger.info("Creator partner watcher started");
    }
    if (process.env.ENABLE_FEATURED_CONTENT_WATCHER === "true") {
        featuredContentWatcher.start(eventBus);
        logger.info("Featured content watcher started");
    }
});
