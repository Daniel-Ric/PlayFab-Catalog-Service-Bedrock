"use strict";

function deployment({code, details, fence, get, page, settings, source, table}) {
    return {
        id: "Deployment",
        title: "Deployment",
        summary: "Configure a reverse proxy, decide whether to enable the browser bridge and roll out changes safely.",
        body: `## Prepare the service

Use a Node.js release tested by CI, currently 22 or 24. Install with ${code("npm ci")} from the project root. Follow ${page("Getting Started", "Getting-Started")} for a new instance. Supply existing environments with their own credentials and persistent data before running ${code("npm start")}. Running setup again can rotate credentials.

**Before opening the listener to traffic**, provide a random ${code("JWT_SECRET")} of at least 32 characters and set both ${code("ADMIN_USER")} and ${code("ADMIN_PASS")} to nonempty values. The ${source("startup check", "src/config/runtimeValidation.js")} checks only the signing secret. Verify ${code("config.security.adminCredentialsConfigured")} in ${get("/health")} from a trusted network.

These are defaults in the ${source("application", "src/index.js")} when settings are absent. The setup wizard may supply different values.

${settings([
    ["PORT", "3000", "Restrict direct access to the listener when a reverse proxy handles traffic."],
    ["NODE_ENV", "unset", "Set to production to hide server error messages in the central error handler and default bridge cookies to Secure."],
    ["LOG_LEVEL", "info", "Debug enables request logging. Check what leaves the host before enabling it."],
    ["TRUST_PROXY", "1", "Use false for direct connections. With proxies, configure the actual trusted hops or comma-separated address ranges."],
    ["ENABLE_DOCS", "false", "The exact value true enables Swagger UI at /docs. The OpenAPI document remains public."],
    ["SWAGGER_SERVER_URL", "http://localhost:3000", "The base document specifies this URL. Supply the external HTTPS base including any API prefix."],
    ["VALIDATE_REQUESTS", "false", "Enables OpenAPI checks after the public index router."],
    ["VALIDATE_RESPONSES", "false", "Takes effect only with request validation enabled."]
])}

Keep ${code("EXPOSE_SENSITIVE_CATALOG_FIELDS")} and ${code("EXPOSE_SENSITIVE_EVENT_FIELDS")} off. Review the ${page("route access table", "Security-and-Authentication")} before publishing any paths. Restrict changes to the title registry at the proxy if only operators should make them. Check the ${source("OpenAPI server selection", "src/config/swagger.js")} against the ${source("base document", "src/docs/openapi-base.yaml")}.

## Place a reverse proxy in front

1. Terminate HTTPS and overwrite forwarded client headers at the trusted boundary. If the public URL includes a prefix, remove that prefix before forwarding to Express. Verify that every route reaches the intended backend and that the configured trust policy identifies the client correctly.
2. Forward ${code("Authorization")} and conditional request headers. Exclude authenticated responses, login, bridge calls and streams from shared caches. Several protected routes emit public cache directives. Keep secrets, cookies and request bodies out of access logs.
3. For ${get("/events/stream")}, forward ${code("Last-Event-ID")}, turn off proxy buffering and set the idle timeout above the chosen heartbeat interval. The ${source("stream hub", "src/services/sseHub.js")} sends a heartbeat every 15 seconds by default. A caller can request a longer interval.
4. Verify the base path with ${code("GET /")}. Confirm that anonymous calls to ${get("/health")} are rejected and that a valid session can inspect it. Check ${get("/marketplace/coverage")} separately before directing browse traffic to a new instance.

${details("Request limits and how they combine", `The ${source("rate limiters", "src/config/rateLimiter.js")} use process-local counters. The global default is 5,000 requests per minute and the login burst limit is 50 per 10 seconds. An additional shared limit of 1,000 per 15 minutes covers protected Marketplace requests, events, webhooks, health and version.

Set ${code("RATE_LIMIT_ENABLE=true")} to add the following limits. ${code("RATE_LIMIT_ENABLED")} is the fallback switch. Positive ${code("RATE_LIMIT_<SCOPE>_MAX")} and ${code("RATE_LIMIT_<SCOPE>_WINDOW_MS")} values override the global ${code("RATE_LIMIT_MAX")} and ${code("RATE_LIMIT_WINDOW_MS")} settings for these scopes.

${table(["Scope", "Default per window"], [
    ["LOGIN", "20 per 15 minutes, in addition to the burst limit"],
    ["CATALOG_INDEX", "6,000 per minute, still subject to the global limit"],
    ["MARKETPLACE", "2,000 per hour, including event streams"],
    ["ADMIN", "1,000 per hour for session, titles, creators and webhooks"],
    ["HEALTH", "500 per 5 minutes"],
    ["VERSION", "200 per 5 minutes"]
])}

The burst and global guards have independent ${code("RATE_LIMIT_LOGIN_BURST_*")} and ${code("RATE_LIMIT_ABUSE_*")} settings. The bridge has its own limiter.`)}

## Choose a browser access model

For direct API calls the ${source("origin list", "src/utils/corsOrigins.js")} defaults to ${code("http://localhost:5173")} and ${code("https://view-marketplace.net")}. Set ${code("CORS_ORIGINS")} to an explicit comma-separated list. Blank input restores the defaults. Origins include scheme and port. The policy strips trailing slashes, allows GET, POST, DELETE and OPTIONS, and advertises ${code("Authorization")}, ${code("Content-Type")} and ${code("If-None-Match")} without credentials.

For a browser that must use a server-held upstream credential, put the optional bridge behind an access-controlled gateway. Prefer serving the browser and bridge from the same origin. The ${source("bridge router", "src/routes/catalogBridge.js")} runs before normal API authentication. Both CSRF checks and the one-use handshake are available to callers who can reach the bridge. Enforce user permissions and allowed upstream actions separately.

### Configure the bridge

1. Set ${code("CATALOG_BRIDGE_ENABLED=true")}. Set ${code("CATALOG_UPSTREAM_ORIGIN")} to a trusted HTTPS origin that serves ${code("/catalog/")} paths. The bridge appends the requested path. Check prefix rewriting before routing to an API mounted at the root.
2. Supply ${code("CATALOG_BEARER_TOKEN")} from server-side secret storage. Both origin and token are unset by default. The fallback keys are ${code("CATALOG_API_ORIGIN")} for the origin, then ${code("CATALOG_ACCESS_TOKEN")} or ${code("PLAYFAB_CATALOG_BEARER_TOKEN")} for the token.
3. Turn off unused proxy modes explicitly. Review the ${source("token generator", "src/scripts/generate-bridge-token.js")} before using it. It prints a token with an admin role and a lifetime of 365 days by default. Choose a suitable role and shorter lifetime with ${code("CATALOG_BRIDGE_TOKEN_ROLE")} and ${code("CATALOG_BRIDGE_TOKEN_EXPIRES_IN")}.

${settings([
    ["CATALOG_BRIDGE_ENABLED", "false", "Mount the router and its middleware."],
    ["CATALOG_BRIDGE_PROXY_ENABLED", "follows bridge", "Enable the plain JSON proxy."],
    ["CATALOG_BRIDGE_SECURE_ENABLED", "follows bridge", "Enable the handshake and encrypted proxy."],
    ["CATALOG_BRIDGE_CSRF_ENABLED", "follows bridge", "Validate the token in each mode."],
    ["CATALOG_BRIDGE_RATE_LIMIT_ENABLED", "follows bridge", "Limit requests that reach the router."],
    ["CATALOG_BRIDGE_RATE_LIMIT_MAX", "120", "Request count per window."],
    ["CATALOG_BRIDGE_RATE_LIMIT_WINDOW_MS", "60000", "Length of the bridge window."],
    ["CATALOG_BRIDGE_MAX_BODY_BYTES", "1048576", "JSON body parser and outbound request size limit."],
    ["CATALOG_BRIDGE_UPSTREAM_TIMEOUT_MS", "60000", "Normal request deadline."],
    ["CATALOG_BRIDGE_FULL_SCAN_TIMEOUT_MS", "300000", "Longer deadline for selected unpaginated GET requests."]
])}

The router is mounted without a path prefix. Its JSON parser, CORS middleware and limiter can also affect later API routes. Check login, admin and index requests again after enabling it. The ${source("request builder", "src/services/catalogBridgeService.js")} applies the longer timeout to unpaginated all, popular, free and tag reads. Any ${code("page")}, ${code("pageSize")}, ${code("skip")} or ${code("limit")} parameter selects the normal deadline.

### Verify browser requests

${table(["Mode", "Request sequence"], [
    ["JSON", `Fetch ${code("GET /api/security/csrf")}. Retain the HttpOnly cookie and send the returned ${code("csrfToken")} in ${code("X-CSRF-Token")} with ${code("POST /api/catalog/proxy")}.`],
    ["Encrypted", `Fetch ${code("GET /api/security/catalog-handshake")}. Include its CSRF token in the encrypted request to ${code("POST /api/catalog/secure")}. Route both requests to the same process. Each attempt consumes its key ID before decryption.`]
])}

If the upstream maps the catalog prefix, use this JSON proxy body to check coverage without changing the catalog.

${fence("json", JSON.stringify({method: "GET", url: "/catalog/marketplace/coverage"}, null, 2))}

The URL must start with ${code("/catalog/")}. The bridge rejects ${code("/catalog/login")} and supplies authorization itself. The JSON proxy passes through the upstream status. The encrypted response wraps that status in the encrypted result.

${details("Cross-origin requests and cookie defaults", `Check the browser network panel for both OPTIONS and the actual request. The main CORS middleware can answer an allowed preflight before bridge middleware runs. For credentialed cross-origin traffic verify the exact allowed origin, credential flag and CSRF header at the public boundary. A 204 alone does not establish that the browser accepted the response.

${settings([
    ["CATALOG_BRIDGE_CORS_ENABLED", "false", "Enable the additional CORS middleware."],
    ["ALLOWED_WEB_ORIGINS", "empty", "Comma-separated origins for bridge CORS."],
    ["CATALOG_BRIDGE_CORS_CREDENTIALS", "true", "Allow credentials on matching bridge responses."],
    ["CATALOG_BRIDGE_CORS_METHODS", "GET, POST, OPTIONS", "Advertised browser methods."],
    ["CATALOG_BRIDGE_CORS_ALLOWED_HEADERS", "Content-Type, X-CSRF-Token", "Advertised request headers."],
    ["CSRF_COOKIE_NAME", "catalog_bridge_csrf", "Cookie name for the JSON proxy."],
    ["CATALOG_BRIDGE_COOKIE_SAMESITE", "Lax", "Falls back to COOKIE_SAMESITE. Verify cross-site cookie policy in the browser."],
    ["CATALOG_BRIDGE_COOKIE_SECURE", "true in production", "Otherwise false. Serve secure cookies over HTTPS."],
    ["CATALOG_BRIDGE_COOKIE_TTL_MS", "1800000", "Cookie lifetime, converted to seconds for Max-Age."],
    ["CATALOG_BRIDGE_HANDSHAKE_TTL_MS", "120000", "Lifetime of an unused in-memory handshake."]
])}

Use credentialed fetches for both the CSRF request and the JSON proxy when crossing origins. See the ${source("bridge settings", "src/config/catalogBridge.js")} for parsing and fallbacks.`)}

## Roll out a change

1. Save a consistent backup using ${page("Storage and Recovery", "Storage-and-Recovery")}. Start the replacement with background jobs disabled and isolate it from traffic that writes state. Test on a separate copy before sharing live data.
2. Compare the route contract, snapshot ID and access checks. Drain the old process and give clients time to save event IDs. Route new handshakes and their follow-up requests together. Plan new logins when rotating the JWT signing secret.
3. Hand off write access to one process. Enable sync and the intended watchers on that process. Keep event consumers connected to the producer because the event bus is local to each process.
4. Recheck ${page("Operations", "Operations")} after cutover. If checks regress, stop the new writer before restoring the previous release and compatible data. Reconcile deliveries during the transition.`
    };
}

function storage({code, details, fence, get, page, source, table}) {
    return {
        id: "Storage-and-Recovery",
        title: "Storage and Recovery",
        summary: "Back up the catalog, preserve watcher progress and restore a consistent event history.",
        body: `## Choose what to persist

Start with a private, writable volume for ${code("src/data/")}. Record every path override before moving the service. Relative overrides can depend on the working directory. Keep signing keys, credentials and configuration in a separate protected store. Use ${page("Configuration", "Configuration")} to find the code that reads each variable.

${table(["Default under src/data", "What you preserve"], [
    [code("titles.json"), `The ${source("alias registry", "src/utils/titles.js")}. Sync needs ${code("prod")}. Development comparison also needs ${code("dev")} and ${code("stage")}.`],
    [code("creators.json"), `The ${source("creator registry", "src/utils/creators.js")}. A missing or unreadable file can leave the process with an empty registry.`],
    [code("playfabDeviceId.json"), `Stable device identity in production when ${code("PLAYFAB_DEVICE_ID")} is unset. The ${source("client", "src/utils/playfab.js")} can fall back to a process-local value on write failure.`],
    [code("webhooks.json"), `The ${source("webhook registry", "src/services/webhookService.js")} includes target URLs, filters and signing secrets. Restrict access to every backup.`],
    [code("catalog-index/"), `Published offers, rating baselines, archives and scans in progress. Override the ${source("index directory", "src/services/catalogIndexStore.js")} with ${code("CATALOG_INDEX_DIRECTORY")}.`],
    [code("devComparisonState.json"), `The last complete ${source("comparison", "src/services/devComparisonService.js")}, recent findings and events awaiting emission.`],
    [code("events.json") + " and " + code("events.json.jsonl"), `Replay snapshot and append log. ${code("SSE_JOURNAL_FILE")} sets the snapshot path. The log adds ${code(".jsonl")} to that full path.`]
])}

Keep watcher files with the volume if you rely on change detection after a restart. Missing baselines can change which events appear while the service rebuilds state.

${table(["Watcher", "Default state file", "Path override"], [
    ["Item", "itemWatcher", "itemWatcherState", "ITEM"],
    ["Content", "contentUpdateWatcher", "contentUpdateWatcherState", "CONTENT_UPDATE"],
    ["Subscription", "subscriptionWatcher", "subscriptionWatcherState", "SUBSCRIPTION"],
    ["Sales", "salesWatcher", "salesWatcherState", "SALES"],
    ["Featured", "featuredContentWatcher", "featuredContentState", "FEATURED_CONTENT"]
].map(([label, file, state, prefix]) => [
    source(label, "src/services/" + file + ".js"), code(state + ".json"), code(prefix + "_WATCH_STATE_FILE")
]))}

* **Item and content watchers** append ${code(".cursor.json")} to each state file path. Preserve both files for each watcher. The ${source("cursor", "src/utils/watcherCursor.js")} normally overlaps scans by 15 minutes and reconciles seven days of history every six hours.
* **Content observations** stay in ${code("src/data/catalog-index/content-update-observations.json")} even when the index directory is overridden. This ${source("observation history", "src/services/contentUpdateWatcher.js")} keeps up to 100,000 records within 32 MiB.
* **Process memory** includes active SSE clients, pending webhook deliveries, bridge handshakes, caches, the ${source("price baseline", "src/services/priceWatcher.js")} and the ${source("last trending result", "src/services/trendingWatcher.js")}. Plan reconnections and reconcile changes after a restart.

## Read the index on disk

Use ${get("/marketplace/coverage")} for the active view. Compare the top-level ${code("snapshotId")} with ${code("sync.id")}. They can differ while a scan prepares the next snapshot. An interrupted scan leaves the previous publication visible.

${table(["Inside the index directory", "Recovery rule"], [
    [code("snapshot.json"), "Preserve the complete file with its ID, timestamps and projected items. Rebuilding from current upstream results can lose local history."],
    [code("checkpoint.json"), "Full scan state, including pending partitions and continuation tokens. Keep tokens private."],
    [code("incremental-checkpoint.json"), "Incremental scan state. Preserve it alongside the last published snapshot."],
    [code("<scan-id>/<sequence>.json"), "Numbered pages for the matching checkpoint. Preserve every page from 1 through its sequence number."],
    [code("snapshots/<snapshot-id>.json"), "Short-lived copies for clients still paging through older results. Readers allow 120 seconds from the retained file modification time."],
    [code("writer.lock"), "Active writer ownership. Exclude runtime locks and temporary files from a clean restore."]
])}

${details("How scans publish and archive items", `The ${source("scanner", "src/services/catalogPartitionScanner.js")} requests 50 records per page. A full scan partitions by creation date and includes a separate range for missing dates. Dense ranges can split by date or ID. A growing partition count can accompany successful progress.

With a published snapshot, incremental scans start 15 minutes before its horizon. Creation and start dates also get at least a day of lookback. The worker checks every 30 seconds, skips overlapping ticks and allows up to 20 pages per scan call. It also runs a full scan when the last full scan is at least 24 hours old.

The ${source("store", "src/services/catalogIndexStore.js")} writes nonempty pages before their checkpoint and publishes only a completed scan. Full scans can mark absent older offers as ${code("archived")} with availability ${code("not_observed")}. Incremental scans preserve unseen records. Readers check for external changes at most once every five seconds when idle.`)}

## Take a consistent backup

1. Record the deployed revision, path overrides, snapshot ID, last full scan time and each consumer's saved event ID. Check for active scan or watcher work. Let current writes and webhook attempts finish where possible.
2. Drain traffic and stop all writers, including scheduled CLI runs. Copy the complete data set and external state paths into a protected backup. Preserve modification times and file ownership. A rename protects one file at a time. A checkpoint, its pages and the journal can change between separate copies.
3. Validate a copy offline. Confirm that its title mapping contains the expected aliases, its checkpoint directories match the scan IDs and its replay files come from the same backup. Keep an untouched copy until service checks pass.

${details("Check copied files without displaying their contents", `Run this Bash example with Node.js from the copy of the index directory. It checks JSON syntax and detects missing pages in unfinished scans. It leaves files unchanged. A new installation may have no published snapshot yet.

${fence("bash", `node <<'NODE'
const fs = require("node:fs");
function read(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    throw Error("Missing, unreadable or malformed file " + file);
  }
}
if (fs.existsSync("snapshot.json")) {
  const snapshot = read("snapshot.json");
  if (!snapshot.id || !Array.isArray(snapshot.items)) throw Error("Invalid snapshot");
}
for (const name of ["checkpoint.json", "incremental-checkpoint.json"]) {
  if (!fs.existsSync(name)) continue;
  const scan = read(name);
  if (scan.status === "complete") continue;
  if (!/^[0-9a-f-]{36}$/.test(scan.id) || !Number.isSafeInteger(scan.sequence) || scan.sequence < 0)
    throw Error("Invalid checkpoint");
  for (let i = 1; i <= scan.sequence; i++) {
    if (!Array.isArray(read(scan.id + "/" + i + ".json"))) throw Error("Invalid page");
  }
}
console.log("Available index files passed structural checks");
NODE`)}

Keep parse errors private. A successful check covers file structure only. Confirm the expected snapshot ID and active catalog separately.`)}

## Restore and resume

1. Start with the compatible application revision and a separate restore directory. Restore the files together, check write permissions and reapply overrides. Block outbound webhook delivery during a rehearsal. Keep restored subscriptions isolated from live recipients.
2. Inspect the restored index from the project root using ${code("node src/scripts/sync-catalog-index.js --status")}. Verify the directory first because the ${source("CLI", "src/scripts/sync-catalog-index.js")} creates a missing directory. The status mode makes no scan request.
3. Start one writer. To resume manually with the automatic worker stopped, use ${code("node src/scripts/sync-catalog-index.js --max-pages=5")} for the full checkpoint or add ${code("--incremental")} for an incremental checkpoint. These commands contact PlayFab and write data. Without an existing snapshot, incremental mode starts a full scan.
4. Compare coverage with the backup and request a small page through ${get("/marketplace/browse")}. Check watcher errors in ${get("/health")}. Reconnect consumers using their last processed IDs. Follow ${page("Events and Webhooks", "Events-and-Webhooks")} to reconcile a replay gap before resuming normal delivery.

**If a writer appears stuck**, check the host and PID on the lock. The ${source("recovery code", "src/services/catalogLockRecovery.js")} clears a valid local lock only when the OS reports that its process no longer exists. Check other hosts and scheduled tasks before intervening. Preserve evidence and recover into a clean directory if ownership is uncertain. An optional ${code("PLAYFAB_SHARED_BUDGET_DIRECTORY")} has separate ${source("request locks and cooldown files", "src/services/sharedUpstreamBudget.js")}.

## Recover event history

The ${source("journal", "src/services/eventJournal.js")} merges the snapshot with complete lines in the append log and truncates an unfinished final line on load. Preserve a copy before opening damaged files. Restore both files from the same backup if parsing fails. The journal starts compaction at 1 MiB of appended data and retains up to seven days within a 128 MiB record budget.

Daily ${code("events.json.audit-YYYY-MM-DD.jsonl")} files contain metadata such as IDs and counts. Keep them separately when needed for investigation. They cannot reconstruct full event payloads. After restoring an older backup, deduplicate reprocessed events and refresh the affected catalog records.`
    };
}

function troubleshooting({code, details, fence, get, page, slug, source, table}) {
    return {
        id: "Troubleshooting",
        title: "Troubleshooting",
        summary: "Isolate failures by request path, distinguish cache hits from stale snapshots and identify the next safe check.",
        body: `## Locate the failing layer

Start with the exact HTTP method, path, status, timestamp and service revision. Retain ${code("error.traceId")} when present. Remove credentials, query secrets, webhook URLs and host details before sharing an incident. Use the ${page("Bash sign-in helper", "Getting-Started", slug("Sign in from Bash"))} for protected checks.

${fence("bash", `curl -sS -o /dev/null -w 'Root HTTP %{http_code}\\n' "$BASE/"
curl -fsS "$BASE/marketplace/coverage" |
  jq '{status, reason, snapshotId, updatedAt, scan: .sync.status, error: .sync.lastError.reason}'
api /titles | jq 'map(.alias)'
api /health | jq '{flags, upstream: .playfab.upstreamChecks, guard: .playfab.guard.totals}'`)}

1. **No root response** — Check listener startup, port, external path prefix and gateway logs. If a local check works, compare the path and method received by Express. A startup configuration error appears before the port opens.
2. **Root works, coverage fails** — Check directory permissions, JSON parse errors and available disk space. Public index requests load local files. They can succeed during a PlayFab outage.
3. **Coverage works, titles fail** — Check the login token and proxy forwarding. ${get("/titles")} uses the local registry. Once it works, confirm that the failing alias appears in the list.
4. **Titles work, upstream reads fail** — Inspect session, store checks and per-endpoint queues below. Compare ${code("playfab.titleId")} with the affected title. Health can probe a different title from the one requested.
5. **Only the browser fails** — Check the OPTIONS response as well as the actual request. Compare the origin including its port, allowed headers, browser cookie warnings and proxy redirects with ${page("Deployment", "Deployment")}.

## Interpret an HTTP response

Use the status and route together. The ${source("error handler", "src/index.js")} supplies a nested error on many paths, while ${source("route validation", "src/middleware/validate.js")} returns an ${code("errors")} array. Login and rate limit failures can have other shapes. Production can hide details of server errors.

${table(["Status or symptom", "Check next"], [
    ["204 or 304", `The ${source("ETag middleware", "src/middleware/etag.js")} returns 204 when the handler returns no value and 304 when the validator matches. For 304, reuse the saved representation or retry once without ${code("If-None-Match")}.`],
    ["400 on browse", `Keep the filters, sort and limit unchanged when sending ${code("pagination.nextCursor")}. Start over after editing any filter. Check the limit range of 1 through 1,000 and validate numeric and date inputs.`],
    ["401", `Check the case-sensitive ${code("Bearer")} prefix and the space before the token. For login errors, verify the current credentials and JSON field names. For an upstream error after successful authentication check ${code("playfab.session")}.`],
    ["403", `Check expiry, signing key rotation and the required role. For bridge requests check the CSRF token and the destination path. See ${page("Security and Authentication", "Security-and-Authentication")}.`],
    ["404", `Verify the mount prefix, method and ${source("alias mapping", "src/utils/titles.js")}. An item can fail the ${source("details filter", "src/utils/playfab.js")} if it lacks display properties, a neutral title or an image URL.`],
    ["409 on browse", "The cursor points to a snapshot that is no longer available. Restart from the first page and deduplicate by item ID."],
    ["413", "Check gateway limits first. The login JSON parser uses 100kb and the main JSON parser uses 200kb. An enabled bridge installs its parser earlier in the chain."],
    ["429", "Stop parallel retries. Check the Retry-After header, IP-based limits and stream counts. Compare upstream throttling on the same instance."],
    ["500", `Correlate the failure time with server logs. Check for invalid title IDs, unreadable state or a validation error after deploying an OpenAPI change.`],
    ["502", `The ${source("creator page reader", "src/services/creatorPagesService.js")} rejects missing detail records and repeated upstream tokens. Bridge transport failures can also produce this response.`],
    ["503", "Check whether comparison data is still initializing, the stream hub is full, a circuit is open, a shared budget is busy or bridge credentials are missing."],
    ["504 from bridge", `Check the gateway timeout against the ${source("upstream deadline", "src/services/catalogBridgeService.js")}. Test a paginated read before extending a timeout.`]
])}

## Browse returns empty or old data

${table(["Evidence", "Decision"], [
    [code("initial_import_pending"), `Treat a null ${code("meta.total")} as unknown. Compare ${code("sync.pages")} for the same scan ID across worker ticks. Check the ${code("prod")} alias, sync switch and writer permissions if progress stops.`],
    [code("totalIsExact=true"), "The count is exact for that snapshot and query. Check updatedAt and asOf before treating it as current."],
    ["Unexpected zero matches", `Try ${code("GET /marketplace/browse?scope=all&limit=1")}. Add filters one at a time. Archived records require a separate ${code("archived=true")} query.`],
    ["Old results with recent scans", `Compare ${code("sync.lastFullScanAt")} with ${code("updatedAt")}. Incremental scans can publish while reconciliation of older missing offers is still pending.`],
    ["Different results across requests", "Compare snapshot IDs and the active data mount on each instance. Check for an intermediary cache and allow the reader time to reload after publication."]
])}

Inspect ${code("sync.lastError.reason")} in ${get("/marketplace/coverage")}. The ${source("partition scanner", "src/services/catalogPartitionScanner.js")} preserves incomplete work.

* ${code("upstream_error")} — Check session and throttling first. Let the existing writer resume after recovery.
* ${code("invalid_upstream_page")} — An item list or ID was missing. Record the scan ID and page number. Check for upstream response changes.
* ${code("cursor_repeated")} — The same continuation token appeared again. Preserve the checkpoint privately and investigate the affected range if it recurs.
* ${code("unsplittable_partition")} — The search window cannot be divided further. Keep the last published snapshot and report the affected range. Editing pending partitions can silently omit results.

Follow ${page("Storage and Recovery", "Storage-and-Recovery")} for checkpoint and lock handling.

## Separate latency from throttling

Take two samples of ${get("/health")} on the same instance, leaving more than five seconds for its probes to expire. Compare changes in counters. A new process starts with fresh metrics.

${fence("bash", `api /health | jq '{
  uptime: .runtime.process.uptimeSeconds,
  endpoints: [.playfab.guard.endpoints[] |
    {titleId, endpoint, queue, throttled, failed, circuitRejected, circuit}],
  cache: (.cache.dataCache | {size, memory, metrics})
}'`)}

1. **Queued work rises without throttling** — Reduce parallel scans and expensive expansions. The ${source("upstream guard", "src/services/playfabUpstreamGuard.js")} tracks each title and endpoint separately. Search and SearchItems allow one concurrent request each. GetItem and GetItems each allow four. These policies space starts by at least 600 ms.
2. **Throttled rises** — The counter includes upstream 429 and 503 responses. Respect the ${source("retry delay", "src/utils/retryAfter.js")}. When both the header and body give a delay, the client uses the longer one. More retries can keep the queue busy.
3. **Circuit opens** — Three consecutive tracked throttling failures open the circuit for 15 seconds. Wait for ${code("circuit.openUntil")} in Unix milliseconds. One probe can proceed in the half-open state. The guard counts rejected calls separately.
4. **503 continues with a closed circuit** — Check ${code("PLAYFAB_SHARED_BUDGET_DIRECTORY")} if configured. The ${source("shared limiter", "src/services/sharedUpstreamBudget.js")} can report a busy lock after 60 seconds. Check ownership and the health of the shared filesystem.

## Explain a cache discrepancy

The ${source("data cache", "src/config/cache.js")} defaults to 20,000 entries, a five-minute lifetime, a 256 MiB estimated size budget and 128 MiB for derived entries. Individual reads can choose shorter lifetimes. ${code("metrics.inflightHits")} counts callers sharing work already in progress. These callers also count as misses. Estimated cache sizes cover only part of process memory.

For ${get("/marketplace/details/{alias}/{itemId}")}, compare one ordinary request with ${code("fresh=true")} and no conditional header. The ${source("controller", "src/controllers/marketplace/detailsController.js")} normally caches details for two minutes. A fresh request uses a direct item lookup and sets ${code("no-store")}. Expanded prices and references can still use their own caches. The public browse index changes only after a snapshot is published.

## Operational FAQ

${details("Why is health green while a watcher is stuck?", `The ${source("health flags", "src/controllers/healthController.js")} summarize session and store probes. Inspect each watcher separately. A long-running scan can be in flight while later ticks are skipped. Compare its last duration and error to its interval. Verify event filters only after confirming the watcher has produced a matching change.`)}

${details("Why does development comparison return 503 or stale data?", `The ${source("comparison worker", "src/services/devComparisonService.js")} needs complete scans of prod, dev and stage. Before the first successful comparison, ${get("/marketplace/dev-comparison")} returns 503. Check ${code("watchers.devComparisonWatcher.config.progress")}. A previous snapshot can remain available with ${code("stale=true")} after an error, a missing stage ID or more than two intervals without a new comparison.`)}

${details("Why does a stream disconnect or return only heartbeats?", `Confirm that the proxy flushes the initial ${code("ready")} event. Check exact event names and creator filters. Default capacity is 100 streams per identity and 1,000 per process. The ${source("hub", "src/services/sseHub.js")} can close a slow client after a 30-second drain timeout or a pending queue above 32 MiB. Resume as described in ${page("Events and Webhooks", "Events-and-Webhooks")}.`)}

${details("What should I include in a support report?", `Use the ${source("support guide", "SUPPORT.md")}. Include a small redacted reproducer, version, method, status, time, expected outcome and which checks succeeded. For security concerns use the ${source("security policy", "SECURITY.md")}. Keep raw health responses, tokens, webhook records and checkpoints private.`)}`
    };
}

function releases({code, details, fence, get, page, repo, source, table}) {
    return {
        id: "Releases",
        title: "Releases",
        summary: "Choose a release channel, preview the version and notes, and verify publication and wiki updates.",
        body: `## Choose a channel

Use [Latest stable](${repo}/releases/latest) for a released build or browse [all releases](${repo}/releases) to evaluate a preview. Record the tag and commit when comparing behavior. The version in package metadata can differ from the published tag.

${table(["Channel", "Trigger and result"], [
    ["Feature work", `Target ${code("preview")} with a pull request. The pull request run validates the change. Publication requires a separate eligible branch run.`],
    ["Preview", `A qualifying push to ${code("preview")} produces a prerelease named ${code("vX.Y.Z-preview.N")}. The stable Latest pointer and stable changelog stay unchanged.`],
    ["Stable", `Promote a reviewed preview through a merge commit into ${code("main")}. Eligible changes publish as ${code("vX.Y.Z")}, update Latest and add a stable changelog entry.`]
])}

To check an installed service, query ${get("/version")}. Use ${code("includePrerelease=true")} when evaluating previews. Inspect ${code("local.versionSource")}, ${code("local.git")}, ${code("remote.status")} and ${code("update.reason")}. The ${source("version checker", "src/services/versionUpdateService.js")} prefers a matching Git tag, caches remote results for 15 minutes by default and can return stale data if a refresh fails. With ${code("source=auto")} it falls back to tags on a release lookup 404.

## Estimate the next version

The ${source("release policy", ".github/scripts/release/policy.mjs")} uses published GitHub releases with matching tag and prerelease status. Drafts are excluded. Stable notes start at the highest published stable version. Preview notes start at the highest matching published release reachable from the target commit. Version calculation starts from stable and accounts for earlier previews.

${table(["Change", "Effect on the release plan"], [
    ["Breaking", `Major. Mark incompatible behavior with ${code("!")} and a ${code("BREAKING CHANGE:")} footer explaining migration. The contract check can detect removed operations, authentication changes and incompatible schemas.`],
    ["Feature", `Minor. A feature commit or compatible API operation change can raise the planned version even when other commits are fixes.`],
    ["Fix or maintenance", "Patch for ordinary fixes, performance changes and other eligible maintenance. Direct production dependency updates also enter the plan."],
    ["Only documentation, tests or CI", "Normally carried forward on stable pushes if there are no contract or production dependency changes. Preview and manual planning can still include them."]
])}

The largest applicable bump wins. For example, with stable ${code("v1.4.2")} and no newer releases, a feature can produce ${code("v1.5.0-preview.1")}. A follow-up fix can produce ${code("v1.5.0-preview.2")}. Promoting both together can publish ${code("v1.5.0")}.

${details("Write changes that appear clearly in the release notes", `The ${source("notes generator", ".github/scripts/release/notes.mjs")} classifies non-merge commits and groups changes by type. Keep subjects short, imperative and specific. The example below describes a hypothetical migration.

${fence("text", `feat(catalog)!: require the item ID for detail lookups

BREAKING CHANGE: Resolve a friendly ID before requesting item details.`)}

The ${source("contract comparison", ".github/scripts/release/contract.mjs")} examines operations, security, parameters, JSON bodies and JSON responses. It skips descriptive fields such as examples. Manually check filter semantics, ordering, pagination, defaults and public fields. A schema can stay identical while existing clients need a migration.`)}

## Preview before publishing

1. Run the checks in ${page("Development", "Development")}. The ${source("CI workflow", ".github/workflows/ci.yml")} validates with Node.js 22 and 24. Review tests, the production dependency audit and wiki validation.
2. In [CI](${repo}/actions/workflows/ci.yml), choose **Run workflow** on ${code("preview")} or ${code("main")}. Leave ${code("publish")} off to inspect the plan. Normally leave ${code("version")} blank. A manual override accepts ${code("X.Y.Z")} at or above the computed target, without a leading v or preview suffix.
3. Read the job summary and inspect the ${code("release-plan")} artifact, retained for seven days. Check the baseline, target commit, release channel, API changes, dependencies and migration text. The ${source("planner", ".github/scripts/release/prepare.mjs")} can report that no changes are publishable.
4. Use manual publication only with explicit release approval. A manual run can include deferred documentation changes. The workflow rechecks branch and release state before publishing.

## Promote preview to stable

Refresh remote references and review the exact range. These commands inspect the branches without merging them.

${fence("bash", `git fetch origin --tags
git rev-parse origin/main origin/preview
git log --oneline --no-merges origin/main..origin/preview
git diff --stat origin/main...origin/preview`)}

1. If there are no new changes, stop. Otherwise reuse an existing promotion pull request or open one from ${code("preview")} into ${code("main")}. Include expected version, behavior changes, migration steps and test results.
2. Wait for approvals and required checks. Recheck both commit IDs immediately before merging. Review any new changes first. Use **Create a merge commit** with ${code("chore: promote preview to stable")} and keep the preview branch.
3. Follow the push run for the actual merge commit through validation, preparation and publication. Confirm the tag points to that commit, verify Latest and check for a single entry in ${source("CHANGELOG.md", "CHANGELOG.md")}. The changelog commit can move main ahead of the release tag.
4. Refresh both branches. Bring stable changes back into preview when needed, preferring a fast-forward when possible. Preserve intervening work and monitor any new branch run.

## Diagnose a missing release

The ${source("publisher", ".github/scripts/release/publish.mjs")} checks the branch tip, published baselines, channel, tag and draft again before finalizing a release.

${table(["Workflow signal", "Action"], [
    ["Preparation skipped", `Check the event, branch, validation results and ${code("[skip release]")} in the push head commit. Pull requests and other branches do not prepare a release.`],
    ["Plan exists, no publication", "Check whether the run was manual with publish disabled or came from the Dependabot actor. A plan containing null carries no publishable release."],
    ["Superseded build or draft", "Compare the workflow SHA to the current branch tip. Inspect the newer run and regenerate the plan for the current revision if necessary."],
    ["Version or baseline rejected", "Check published releases and branch ancestry. Review the minimum version and remove an invalid override before replanning."],
    ["Conflicting tag or existing release", "Compare the tag target, release state and prepared SHA. Preserve published tags. Investigate discrepancies before retrying."],
    ["Release visible, changelog missing", "Check the stable publisher log and branch write permissions. A later eligible stable publication run checks the previous release entry and avoids duplicate version headings."]
])}

## Publish wiki changes

The wiki follows the repository source on main. Release publication and wiki synchronization have separate triggers. Edit the ${source("wiki modules", ".github/scripts/wiki/")} or their input files. Give manually maintained pages distinct names.

${table(["Action", "Result"], [
    [code("npm run wiki:check"), "Validate the generated pages, internal links, source paths, operations and schema coverage without writing files. CI runs this check."],
    [code("npm run wiki:generate"), `Regenerate locally under ${code("build/wiki/")}. Inspect navigation and examples before review.`],
    [source("Sync GitHub Wiki", ".github/workflows/wiki-sync.yml"), `Matching pushes to main publish generated pages automatically. The head commit marker ${code("[skip wiki]")} skips automatic synchronization.`]
])}

If synchronization fails, inspect the [wiki workflow log](${repo}/actions/workflows/wiki-sync.yml). Confirm the wiki is enabled and initialized, then check write access. The ${source("output writer", ".github/scripts/wiki/output.js")} removes obsolete generated pages and preserves unrelated pages. A conflicting unmanaged filename stops the write. Back up or rename the conflicting page before retrying.`
    };
}

function runbookPages(md) {
    const get = route => md.op("GET", route);
    const settings = rows => md.table(["Setting", "Default", "Use"], rows.map(([key, value, tip]) =>
        [md.code(key), md.code(value), tip]));
    const helpers = {...md, get, settings};
    return [deployment, storage, troubleshooting, releases].map(build => build(helpers));
}

module.exports = {runbookPages};
