"use strict";

const fs = require("node:fs");
const path = require("node:path");

function read(ctx, file) {
    return fs.readFileSync(path.join(ctx.root, file), "utf8");
}

function environmentReferences(ctx) {
    const references = new Map();
    for (const file of ctx.files) {
        if (!file.startsWith("src/") || !file.endsWith(".js")) continue;
        const source = read(ctx, file);
        const add = raw => {
            const name = raw.replace(/\$\{[^}]+\}/g, "*");
            if (!/^[A-Z_][A-Z_0-9*]*$/.test(name)) return;
            if (!references.has(name)) references.set(name, new Set());
            references.get(name).add(file);
        };
        for (const match of source.matchAll(/\b(?:process\.)?env\.([A-Z_][A-Z_0-9]*)\b/g)) add(match[1]);
        for (const match of source.matchAll(/\b(?:process\.)?env\[\s*(["'`])([^"'`\n]+)\1\s*\]/g)) add(match[2]);
        for (const match of source.matchAll(/\b(?:readBoolEnv|readIntEnv|boolEnv|intEnv|listEnv|setting)\(\s*(?:env,\s*)?(["'`])([^"'`\n]+)\1/g)) add(match[2]);
        for (const group of source.matchAll(/\bfirstEnv\(env,\s*\[([^\]]+)\]/g)) {
            for (const match of group[1].matchAll(/["']([A-Z_][A-Z_0-9]*)["']/g)) add(match[1]);
        }
    }
    return references;
}

const topics = [
    ["HTTP, authentication and validation", /^(ADMIN_|JWT_|PORT$|NODE_ENV|LOG_LEVEL|TRUST_PROXY|CORS_|SWAGGER_|ENABLE_DOCS|VALIDATE_|EXPOSE_|ETAG_)/,
        "Set proxy trust to match the network path. The default trusts one hop. Response validation requires request validation. Swagger UI is optional and its server URL can be set independently."],
    ["Catalog bridge and cookies", /^(CATALOG_(BRIDGE_|API_|ACCESS_|UPSTREAM_|BEARER_)|PLAYFAB_CATALOG_|ALLOWED_WEB_ORIGINS|SESSION_COOKIE_|COOKIE_|CSRF_)/,
        "The optional browser bridge has its own origin list, cookies and rate limits. Keep its upstream bearer token on the server."],
    ["Request limits", /^RATE_LIMIT_/,
        "The global abuse limit and login burst limit apply even when optional limits are off. In a pattern, replace the asterisk with the scope used in the application, such as MARKETPLACE, CATALOG_INDEX or HEALTH."],
    ["Index and title selection", /^(CATALOG_INDEX_|TITLE_ID|DEFAULT_ALIAS|FEATURED_PRIMARY_ALIAS)/,
        "The index reads the prod alias. Other routes may use an explicit alias or a fallback title ID. Keep the index directory writable and persistent across restarts."],
    ["Item and content watchers", /^(?:ENABLE_)?(?:ITEM_|CONTENT_UPDATE_).*WATCH|^WATCHER_/,
        "If the content update switch is omitted, it follows the item watcher. Keep state files when restarting to preserve checkpoints."],
    ["Other watchers and comparison scans", /WATCH|^TRENDING_|^DEV_COMPARISON_/,
        "Development comparison starts unless explicitly disabled. Check each polling interval before enabling additional jobs."],
    ["Event streams and webhooks", /^(SSE_|WEBHOOK_)/,
        "Tune stream limits separately from webhook retries. Preserve the journal file for replay after restarts."],
    ["Minecraft discovery and creators", /^(MC_|FEATURED_SERVERS_|CREATOR_REGISTRY_|CREATORNAME_)/,
        "Check the language, region and platform when featured content differs between clients. Layout requests have separate concurrency controls."],
    ["Sessions and caches", /TTL|CACHE|^SESSION_/,
        "Check both the endpoint cache and the upstream response cache before changing a lifetime. Session expiry also depends on the token lifetime."],
    ["Catalog search and enrichment", /^(ADV_SEARCH_|MARKETPLACE_|CATALOG_SEARCH_|STORE_|FETCH_|MAX_|MULTILANG_|PAGE_SIZE|REVIEWS_|FX_)/,
        "Batch sizes, scan limits and full item enrichment affect upstream traffic. Check the service that reads a setting before increasing a limit."],
    ["PlayFab connections", /^(OS$|PLAYFAB_|UPSTREAM_|RETRY_|HTTPS?_)/,
        "Review the device identity, shared request budget and timeout together when several processes use the same title."],
    ["Version checks and build metadata", /^(UPDATE_|GITHUB_|GH_|RENDER_|VERCEL_|RAILWAY_|BRANCH_|COMMIT_|SOURCE_VERSION)/,
        "The version service can use build metadata when a checkout has no Git history. Most CI variables are supplied by the build environment."],
    ["Other references", /.*/, "Open the source to check when each setting applies."]
];

function configuration(ctx) {
    const {code, table, source, details, page} = ctx.md;
    const refs = environmentReferences(ctx);
    const groups = topics.map(() => []);
    for (const name of [...refs.keys()].sort()) {
        const readers = [...refs.get(name)].map(file => source(path.posix.basename(file), file));
        groups[topics.findIndex(([, pattern]) => pattern.test(name))].push([code(name), readers.join(", ")]);
    }
    const reference = groups.flatMap((rows, index) => {
        if (!rows.length) return [];
        const [title, , tip] = topics[index];
        return [details(`${title} (${rows.length})`, `${tip}\n\n${table(["Variable", "Read by"], rows)}`)];
    });
    return {
        id: "Configuration",
        title: "Configuration",
        summary: "Set up login, choose a catalog and find the code that reads each environment variable.",
        body: [
            "## Before you start",
            `For a new checkout, follow ${page("Getting Started", "Getting-Started")}. Run ${code("npm run setup")} in a private terminal. The ${source("setup script", "src/scripts/setup.js")} writes local settings, creates missing title and creator files and prints credentials. Keep its output and ${code(".env")} out of issues, logs and commits.`,
            table(["Task", "What to check"], [
                ["Start the process", `Provide a random ${code("JWT_SECRET")} of at least 32 characters. The ${source("startup check", "src/config/runtimeValidation.js")} stops the server if it is missing or too short.`],
                ["Enable admin login", `Set both ${code("ADMIN_USER")} and ${code("ADMIN_PASS")} before exposing the service. See ${page("Security and Authentication", "Security-and-Authentication")}.`],
                ["Choose a catalog", `Check the mapping in ${code("src/data/titles.json")}. The ${source("alias resolver", "src/utils/titles.js")} lowercases the requested alias. Include ${code("prod")} for index sync.`],
                ["Control background traffic", `Review ${code("CATALOG_INDEX_SYNC_ENABLED")} and ${code("ENABLE_DEV_COMPARISON_WATCHER")}. Both run by default. Set each to ${code("false")} to stop those jobs at startup.`]
            ]),
            `Restart after changing startup settings. Use ${page("Operations", "Operations")} to verify the active configuration and inspect watcher status.`,
            "## Find a variable",
            `Open a topic to find the source files that read each setting. The list covers ${refs.size} uppercase names and patterns found in JavaScript under ${code("src/")}. It can miss names built at runtime. A reference in the health controller alone does not guarantee that the service uses the setting.`,
            ...reference
        ].join("\n\n")
    };
}

function endpoint(ctx, route, fallbackAccess) {
    const op = ctx.ops.find(entry => entry.method === "GET" && entry.route === route);
    return {
        link: op ? ctx.md.opLink(op) : ctx.md.code(`GET ${route}`),
        access: op?.access || fallbackAccess
    };
}

function operations(ctx) {
    const {code, table, page, source, fence, details} = ctx.md;
    const coverage = endpoint(ctx, "/marketplace/coverage", "Public");
    const health = endpoint(ctx, "/health", "Bearer");
    const version = endpoint(ctx, "/version", "Bearer");
    return {
        id: "Operations",
        title: "Operations",
        summary: "Check service health, diagnose stale catalog results and recover interrupted background work.",
        body: [
            "## Check a running service",
            table(["Request", "Access", "What it tells you"], [
                [code("GET /"), "Public", "The HTTP server responds. This check makes no PlayFab request."],
                [coverage.link, coverage.access, "The age of the published snapshot and the progress of the latest scan."],
                [health.link, health.access, "Session, store checks, upstream queues, watcher status and process caches."],
                [version.link, version.access, "Local version information and the result of the configured update check."]
            ]),
            `Use the base URL of the instance you are checking. For protected requests follow ${page("the login guide", "Security-and-Authentication")}. Redact host details and credentials before sharing diagnostics.`,
            "## Interpret health results",
            `Read ${code("flags.overall")} in the response body. The ${source("health controller", "src/controllers/healthController.js")} caches its session and store probes for five seconds. A successful HTTP response can still report a failed check.`,
            table(["Signal", "Interpretation and next step"], [
                [code("green"), "Session and store probes passed. Check watchers separately."],
                [code("yellow"), `${code("ok")} is still true. Inspect ${code("playfab.upstreamChecks")} for a failed sample store read or throttling.`],
                [code("red"), `Check ${code("playfab.session")} and ${code("playfab.upstreamChecks.catalogSearch")}. Verify the selected title and whether the store search returned any stores.`],
                [code("watchers"), `Open the affected entry. Compare ${code("lastError")}, ${code("inFlight")} and ${code("msSinceLastRun")} with ${code("configuredIntervalMs")}. A gap greater than four intervals is stale.`],
                [code("playfab.guard.endpoints"), `Check which endpoint has queued requests or an open circuit. Wait for ${code("circuit.openUntil")} before retrying and reduce parallel scans.`],
                [code("cache.dataCache"), `Compare ${code("metrics")} and ${code("memory")} on the same process. Restarting clears process caches.`]
            ]),
            "## Recover an interrupted index scan",
            `1. Read ${coverage.link}. A partial index with ${code("initial_import_pending")} has no completed snapshot. A stale snapshot is more than 26 hours old.
2. Compare ${code("sync.pages")}, ${code("sync.pendingPartitions")} and ${code("sync.lastError")} across checks. The ${source("sync worker", "src/services/catalogIndexStore.js")} normally checks for work every 30 seconds.
3. Check that the process can write to the configured index directory and resolve the ${code("prod")} alias. Preserve the checkpoint files. A completed scan publishes a new snapshot.`,
            details("Inspect or resume from the command line", [
                `Run the ${source("index tool", "src/scripts/sync-catalog-index.js")} from the project root using the same index directory as the service. Check the local state first.`,
                fence("bash", "node src/scripts/sync-catalog-index.js --status"),
                "If you manage the scan manually, the following command fetches up to five pages of a full scan and saves progress. It contacts PlayFab and writes local data. Allow any current writer to finish.",
                fence("bash", "node src/scripts/sync-catalog-index.js --max-pages=5")
            ].join("\n\n")),
            "## Diagnose request failures",
            table(["Symptom", "Next step"], [
                [code("401") + " or " + code("403"), "Check the bearer header, expiry and required role. Renew an expired login token."],
                [`${code("409")} while browsing`, "Restart pagination without the previous cursor. Its snapshot is no longer available."],
                [code("429"), `Respect ${code("Retry-After")} when present. Compare the ${source("HTTP limits", "src/config/rateLimiter.js")} with upstream throttling in the health response.`],
                [code("5xx"), `Record the request path, time and ${code("error.traceId")} when present. Check logs on the serving instance and the ${source("PlayFab guard", "src/services/playfabUpstreamGuard.js")}.`],
                ["Missing events", `Check the producer status and event filters. Follow ${page("Events and Webhooks", "Events-and-Webhooks")} for replay and delivery checks.`]
            ]),
            "## Before exposing the service",
            `Review ${page("Configuration", "Configuration")} for credentials, proxy trust and allowed browser origins. Set ${code("NODE_ENV")} to ${code("production")} to hide internal server errors. Review the public index routes and ${code("/openapi.json")} before enabling Swagger UI. Keep sensitive compatibility modes disabled unless required. Back up persistent data, watcher checkpoints and the event journal before moving an instance.`
        ].join("\n\n")
    };
}

function development(ctx) {
    const {code, table, page, source, fence, details} = ctx.md;
    const scripts = {
        setup: "Initialize local files in a private terminal.",
        start: "Start the Express service and enabled jobs.",
        dev: "Restart on edits. Requires nodemon on the command path.",
        test: "Run the repository test suite.",
        "wiki:check": "Check the generated pages, anchors and source links without writing files.",
        "wiki:generate": "Rebuild the local wiki pages.",
        "bridge:token": "Print a signed bridge token. Keep the output private.",
        update: "Interactively switch to a release in detached HEAD state and install dependencies."
    };
    const commands = Object.keys(ctx.pkg.scripts || {}).sort().map(key => {
        const command = ["test", "start"].includes(key) ? `npm ${key}` : `npm run ${key}`;
        const script = /^(?:node|nodemon) ([\w./-]+\.js)$/.exec(ctx.pkg.scripts[key]);
        return [code(command), scripts[key] || "See package metadata.", script ? source(path.posix.basename(script[1]), script[1]) : source("package.json", "package.json")];
    });
    const dependencies = Object.entries(ctx.pkg.dependencies || {}).sort(([a], [b]) => a.localeCompare(b, "en"));
    return {
        id: "Development",
        title: "Development",
        summary: "Run a focused test, validate an API change and preview the generated wiki before opening a pull request.",
        body: [
            "## Reproduce a failure",
            `Start from ${code("preview")} with Node.js 22 or 24 and npm. Install from the lockfile, then run one relevant file. This example checks marketplace filters.`,
            fence("bash", "npm ci\nnode --test test/marketplaceFilters.test.js"),
            `Choose another file from the ${page("Repository Inventory", "Repository-Inventory")}. The ${source("test runner", "src/scripts/run-node-tests.js")} discovers top-level ${code("*.test.js")} files under ${code("test/")}. Restore mock functions and shared state after each case because tests can share a process.`,
            "## Check your change",
            table(["Change", "Verify before review"], [
                ["Routes or payloads", `Update the ${source("OpenAPI paths", "src/docs/paths/")} and ${source("schemas", "src/docs/schemas/")}. Compare ${code("/openapi.json")} before and after the change. Update the ${source("README", "readme.md")} and ${source("Postman collection", "PlayFab Service - VMC.postman_collection.json")}.`],
                ["Search or pagination", "Check existing filters, empty results and the next page. Keep ordering stable when a query spans pages."],
                ["Events or watchers", `Simulate delivery, a repeated scan and a restart with persisted state. Use local fixtures as in ${source("notification reliability tests", "test/notificationReliability.test.js")}.`],
                ["Environment settings", `Document the setting and verify its reader appears under ${page("Configuration", "Configuration")}. Keep credentials out of fixtures and examples.`]
            ]),
            `Run the checks used by ${source("CI", ".github/workflows/ci.yml")} on both supported Node.js versions. Reinstall dependencies with ${code("npm ci")} after switching versions.`,
            fence("bash", "npm test\nnpm run wiki:check\nnpm audit --omit=dev --audit-level=critical"),
            `Target ${code("preview")} for feature pull requests. Include the observed behavior, test results and any migration steps for existing clients. Follow the ${source("contribution guide", "CONTRIBUTING.md")}.`,
            "## Preview a wiki change",
            `Edit the source documents or the ${source("wiki modules", ".github/scripts/wiki/")}. Run the ${source("generator", ".github/scripts/generate-wiki.js")} locally.`,
            fence("bash", "npm run wiki:generate"),
            `Inspect ${code("build/wiki/")} for stale examples and private data. The ${source("wiki workflow", ".github/workflows/wiki-sync.yml")} rebuilds managed pages on matching pushes to ${code("main")} or a manual run. The marker ${code("[skip wiki]")} in the head commit skips automatic publication. Edit generated pages at their source. Keep custom pages under distinct names without the generation marker.`,
            "## Command reference",
            table(["Command", "Effect", "Entry point"], commands),
            details(`Runtime dependencies (${dependencies.length})`, [
                `The ranges below come from ${source("package.json", "package.json")}. For resolved versions and transitive dependencies, see the ${source("lockfile", "package-lock.json")}.`,
                table(["Package", "Declared range"], dependencies.map(([name, range]) => [code(name), code(range)]))
            ].join("\n\n"))
        ].join("\n\n")
    };
}

function inventory(ctx) {
    const {code, source, details, table, page} = ctx.md;
    const directories = [
        ["Routes", "src/routes/"], ["Controllers", "src/controllers/"], ["Services", "src/services/"],
        ["Middleware", "src/middleware/"], ["Utilities", "src/utils/"], ["Configuration", "src/config/"],
        ["Command line scripts", "src/scripts/"], ["OpenAPI paths", "src/docs/paths/"],
        ["OpenAPI schemas", "src/docs/schemas/"], ["OpenAPI parameters", "src/docs/parameters/"],
        ["OpenAPI base", "src/docs/"], ["Tests", "test/"], ["Application", "src/"]
    ];
    const groups = directories.map(() => []);
    for (const file of ctx.files) {
        const i = directories.findIndex(([, dir]) => file.startsWith(dir));
        if (i !== -1) groups[i].push(file);
    }
    const lists = directories.flatMap(([label, dir], i) => {
        if (!groups[i].length) return [];
        const link = file => source(file.slice(dir.length), file);
        const body = dir === "test/" ? [
            `Counts show top-level ${code("test(...)")} calls in source. Run ${code("npm test")} for actual execution results.`,
            table(["Test file", "Declarations"], groups[i].map(file => [
                link(file), String((read(ctx, file).match(/^test\s*\(/gm) || []).length)
            ]))
        ].join("\n\n") : groups[i].map(file => `- ${link(file)}`).join("\n");
        return [details(`${label} · ${dir} (${groups[i].length})`, body)];
    });
    return {
        id: "Repository-Inventory",
        title: "Repository Inventory",
        summary: "Follow a request through the application or jump directly to a source file, schema or test.",
        body: [
            "## Trace an item details request",
            `Start with ${endpoint(ctx, "/marketplace/details/{alias}/{itemId}").link}. Follow the request to locate the layer responsible for a change.`,
            table(["Step", "Source", "What to inspect"], [
                ["1. Mount", source("index.js", "src/index.js"), "Middleware order, authentication and route prefixes"],
                ["2. Route", source("details.js", "src/routes/marketplace/details.js"), "Path parameters and request validation"],
                ["3. Controller", source("detailsController.js", "src/controllers/marketplace/detailsController.js"), "Options, freshness and the HTTP response"],
                ["4. Service", source("marketplaceService.js", "src/services/marketplaceService.js"), "Item lookup and optional price, review or reference data"],
                ["5. Transport", source("playfab.js", "src/utils/playfab.js"), "Upstream requests, caching and item transformation"],
                ["6. Contract", source("marketplace.details.yaml", "src/docs/paths/marketplace.details.yaml"), "Documented parameters and responses"]
            ]),
            `See ${page("Architecture", "Architecture")} for the service boundaries and ${page("Development", "Development")} for local checks.`,
            "## Browse by directory",
            `The lists cover ${ctx.files.length} JavaScript and YAML files under ${code("src/")} and ${code("test/")}. Paths inside each group are relative to its directory.`,
            ...lists
        ].join("\n\n")
    };
}

function operationsPages(ctx) {
    return [configuration(ctx), operations(ctx), development(ctx), inventory(ctx)];
}

module.exports = {operationsPages};
