"use strict";

const {EVENT_NAMES} = require("../../../src/config/eventNames");

function gettingStarted({code, fence, op, page, source}) {
    return {
        id: "Getting-Started",
        title: "Getting Started",
        summary: "Start a local instance, inspect its first catalog import and make an authenticated request.",
        body: `## Install and configure

Use Node.js 22 or 24 with npm. The examples use Bash, curl and jq. Run the setup wizard in a private terminal. It writes ${code(".env")}, generates the admin password and JWT signing secret, and displays the credentials when it finishes.

${fence("bash", `git clone https://github.com/Daniel-Ric/PlayFab-Catalog-Service-Bedrock.git
cd PlayFab-Catalog-Service-Bedrock
npm ci
umask 077
if [[ ! -f .env ]]; then
  npm run setup
fi
npm start`)}

If you already have a configuration, keep it and check ${page("Configuration", "Configuration")} before rerunning setup. The ${source("wizard", "src/scripts/setup.js")} generates new credentials on every run. Store the password securely and keep ${code(".env")} out of version control.

## Check the first import

Leave the server running. In a second terminal, set the address to the port chosen during setup. These requests need no credentials.

${fence("bash", `BASE=http://127.0.0.1:3000
curl -fsS "$BASE/" | jq
curl -fsS "$BASE/openapi.json" | jq '{title: .info.title, paths: (.paths | length)}'
curl -fsS "$BASE/marketplace/coverage" |
  jq '{status, updatedAt, pages: .sync.pages, error: .sync.lastError}'`)}

The root response confirms that Express is listening. ${op("GET", "/marketplace/coverage", "Coverage")} tells you whether a snapshot is ready. During the initial import, ${code("partial")} with ${code("initial_import_pending")} is expected. If the page count stops moving, check the last sync error, the ${code("prod")} alias and whether ${code("CATALOG_INDEX_SYNC_ENABLED")} was set to ${code("false")}.

## Sign in from Bash

Use the same terminal for the remaining examples. ${op("POST", "/login")} issues an admin token for one hour. The helper reads the password without echoing it and sends the authorization header through standard input. Keep the token in this shell.

${fence("bash", String.raw`set +x
set -o pipefail
login() {
  local user password
  IFS= read -r -p 'Admin username > ' user || return 1
  IFS= read -r -s -p 'Admin password > ' password || return 1
  printf '\n' >&2
  printf '%s' "$password" |
    jq -Rs --arg user "$user" '{username: $user, password: .}' |
    curl -fsS -H 'Content-Type: application/json' --data-binary @- "$BASE/login" |
    jq -er '.token | strings | select(length > 0)'
}
api() {
  local path=$1
  shift
  [[ -n "$TOKEN" ]] || return 1
  printf 'Authorization: Bearer %s\n' "$TOKEN" |
    curl -fsS -H @- "$BASE$path" "$@"
}
TOKEN=$(login) && api /titles | jq -r '.[].alias'`)}

Expect a list of aliases, usually including ${code("prod")}. A successful ${op("GET", "/titles")} checks your credentials using the local title registry. To check upstream connectivity next, inspect ${op("GET", "/health")}.

${fence("bash", `api /health | jq '{ok, flags, checks: .playfab.upstreamChecks}'`)}

Continue with ${page("Catalog Recipes", "Catalog-Recipes")} or open ${code("/docs")} if you enabled Swagger UI. When the token expires, run ${code("TOKEN=$(login)")} again. When finished, run ${code("unset TOKEN")}.`
    };
}

function catalogRecipes({code, fence, op, page, signIn, table}) {
    return {
        id: "Catalog-Recipes",
        title: "Catalog Recipes",
        summary: "Find an offer, follow the right cursor and check its price and availability.",
        body: `## Choose a starting point

${table(["Task", "Request"], [
    ["Browse a public snapshot", op("GET", "/marketplace/browse")],
    ["Build a discovery screen", op("GET", "/marketplace/home")],
    ["Search a title in a chosen language", op("POST", "/marketplace/search/items/{alias}")],
    ["Filter by pack kind and inspect facets", op("POST", "/marketplace/search/advanced/{alias}")],
    ["Read a creator's page manifests", op("GET", "/marketplace/creator-pages/{alias}")]
])}

## Browse worlds without signing in

The index reads the local ${code("prod")} snapshot. Both ${code("world")} and ${code("worldtemplate")} select worlds. The response category stays ${code("worldtemplate")}.

${fence("bash", `BASE=http://127.0.0.1:3000
browse() {
  curl -fsS -G "$BASE/marketplace/browse" \\
    --data-urlencode category=world \\
    --data-urlencode sort=price \\
    --data-urlencode limit=12 "$@"
}
FIRST=$(browse) &&
  jq '{status: .coverage.status, total: .meta.total, cards: [.items[] | {Id, Title}]}' <<<"$FIRST"`)}

A null total means the first import is still pending. If a complete snapshot has zero matches, inspect ${op("GET", "/marketplace/index-stats", "category counts")} or remove a filter.

### Get the next page

${fence("bash", `CURSOR=$(jq -r '.pagination.nextCursor // empty' <<<"$FIRST")
if [[ -n "$CURSOR" ]]; then
  browse --data-urlencode "cursor=$CURSOR" | jq '{meta, pagination}'
fi`)}

Keep the filters, sort order and limit unchanged. HTTP 400 can mean the cursor belongs to a different query. Replaced snapshots remain readable for two minutes. On HTTP 409, discard the old cursor and start at page one.

## Search a title

Run the ${signIn} steps first. This example uses the ${code("api")} function and the ${code("prod")} alias. Replace it with another alias from ${op("GET", "/titles")} if needed.

${fence("bash", `ALIAS=prod
QUERY='{"search":"dragon","language":"en-US","count":12}'
search_items() {
  api "/marketplace/search/items/$ALIAS" \\
    -H 'Content-Type: application/json' --data-binary "$1"
}
RESULT=$(search_items "$QUERY") &&
  jq '.items[] | {id, title, creatorName, price}' <<<"$RESULT"`)}

Native search uses lowercase ${code("id")} and a PlayFab continuation token. Browse uses ${code("Id")} and a local cursor. For another search page, send the original JSON body with ${code("continuationToken")} added.

${fence("bash", `NEXT=$(jq -r '.pagination.continuationToken // empty' <<<"$RESULT")
if [[ -n "$NEXT" ]]; then
  BODY=$(jq --arg next "$NEXT" '. + {continuationToken: $next}' <<<"$QUERY")
  search_items "$BODY" | jq '.items[] | {id, title}'
fi`)}

For store-specific offers, use ${op("POST", "/marketplace/search/store/{alias}", "store search")} with a store ID or alternate ID. When using advanced search in cursor mode, check ${code("coverage.status")} before interpreting facets. They describe the pages scanned in that response.

## Inspect one result

The commands below use the first search result. If the list is empty, change the search text and rerun the previous request.

${fence("bash", `if ITEM=$(jq -er '.items[0].id | strings | select(length > 0) | @uri' <<<"$RESULT"); then
  api "/marketplace/details/$ALIAS/$ITEM" -G \\
    --data-urlencode 'expand=prices,reviews,refs' |
    jq '{Id, Title, StorePrices, reviewSummary: .Reviews.summary,
         references: [.ResolvedReferences[]? | .Id]}'
  api "/marketplace/availability/$ALIAS/$ITEM" |
    jq '{available, isFree, prices, subscriptions, clientVersions,
         activeStores: [.stores[] | select(.active) | {id, prices, endDate}]}'
fi`)}

* ${op("GET", "/marketplace/details/{alias}/{itemId}", "Details")} returns the item plus requested expansions. Store lookup is bounded by ${code("STORE_MAX_FOR_PRICE_ENRICH")}. Add ${code("fresh=true")} to refresh the base item. Expansions can still use their own caches.
* ${op("GET", "/marketplace/availability/{alias}/{itemId}", "Availability")} evaluates the catalog and store windows on every read. The start is inclusive and the end exclusive. An available item qualifies as free with a zero catalog price or an active store whose valid prices for the item are all zero.
* A missing price is unknown. A subscription window describes catalog membership. Neither tells you what a particular player owns.

If an ID appears in search but details returns HTTP 404, check the title alias and inspect availability. The details projection also requires display properties, a neutral title and an image URL. See ${page("Runtime Data Flow", "Runtime-Data-Flow")} for the lookup and caching rules.`
    };
}

function security({code, fence, op, page, signIn, source, table}) {
    return {
        id: "Security-and-Authentication",
        title: "Security and Authentication",
        summary: "Check route access, distinguish API credentials from upstream sessions and diagnose rejected requests.",
        body: `## Which credentials does a route need?

${table(["Access", "Routes"], [
    ["Public", [code("/"), code("/openapi.json"), code("/docs"), op("POST", "/login")].join(", ")],
    ["Public index", ["browse", "home", "index-stats", "coverage"].map(name => op("GET", "/marketplace/" + name, name)).join(", ")],
    ["Bearer JWT", "Other Marketplace routes, including " + op("GET", "/marketplace/mc-token") + ", plus titles, creators, health, version and the event stream"],
    ["Admin JWT", op("GET", "/session/{alias}") + " and all " + code("/webhooks") + " routes"]
])}

Swagger UI appears only with ${code("ENABLE_DOCS=true")}. Login takes the configured admin credentials and returns a signed JWT with ${code("role=admin")}. Use the ${signIn} steps to keep credentials out of command history. The signing secret must have at least 32 characters and belongs on the server.

The ${source("route registrations", "src/index.js")} apply an admin rate limiter to titles and creators. They require a valid Bearer token without an explicit admin role check. This includes ${op("POST", "/titles")} and ${op("DELETE", "/titles/{alias}")}. Restrict access to those writes at your gateway if only operators should change the local registry.

## Keep the credentials separate

* The API JWT authorizes requests to this service. Send it in ${code("Authorization: Bearer <jwt>")} over HTTPS outside local development.
* A PlayFab session belongs to the backend. The ${source("session controller", "src/controllers/sessionController.js")} returns authentication status, PlayFab ID and expiry. It keeps session tickets and entity tokens out of this response.
* The Minecraft Services token from ${op("GET", "/marketplace/mc-token")} is a separate credential. Keep the response out of logs, shared caches and browser storage.

## Control sensitive fields

The ${source("catalog sanitizer", "src/utils/catalogSanitizer.js")} masks credential fields and keys and URLs inside ${code("Contents")} by default. Keep the following settings disabled for ordinary catalog clients.

${table(["Setting", "When enabled"], [
    [code("EXPOSE_SENSITIVE_CATALOG_FIELDS"), "Protected Marketplace routes require an admin JWT. Search also requires this flag and an admin JWT for " + code("includeRaw=true") + "."],
    [code("EXPOSE_SENSITIVE_EVENT_FIELDS"), "The event stream requires an admin JWT. Review which recipients can receive webhook payloads."]
])}

The four public index routes run before these guards. They serve projected cards and status data. The optional ${source("catalog bridge", "src/routes/catalogBridge.js")} has separate origin, CSRF and handshake settings under ${page("Configuration", "Configuration")}.

## Diagnose an access failure

${fence("bash", `api /titles -o /dev/null -w 'HTTP %{http_code}\\n'`)}

1. **401** — Check that the header is present. For a failed login, verify the credentials from the latest setup run.
2. **403** — Obtain a new token after expiry or signing key rotation. If the new token also fails, check the route's role and sensitive-field settings.
3. **429** — Pause retries and inspect rate limits. Close unused event streams before reconnecting.
4. **Only the browser fails** — Compare the page origin, including its port, with ${code("CORS_ORIGINS")}. The main CORS policy advertises GET, POST, DELETE and OPTIONS. Cross-origin PATCH requests may fail preflight even with a valid token.

Set ${code("TRUST_PROXY")} to match the actual reverse proxy path so IP-based limits see the intended client. See ${source("CORS origin selection", "src/utils/corsOrigins.js")} and ${page("Operations", "Operations")} for deployment checks.`
    };
}

function architecture({code, fence, op, page, source, table}) {
    return {
        id: "Architecture",
        title: "Architecture",
        summary: "Follow requests from Express to the catalog snapshot, PlayFab and the notification services.",
        body: `## Choose the data source

A browse request reads a local snapshot. A title-specific search can reach PlayFab. Watchers poll independently and publish changes to connected consumers.

${fence("mermaid", `flowchart TD
    Client[Catalog client] --> API[Express routes]
    API -->|Public index| Index[Snapshot reader]
    Index --> Disk[(Local catalog files)]
    API -->|Bearer JWT| Service[Controllers and services]
    Service --> Cache[Process caches]
    Cache -->|Cache miss| PF[PlayFab transport]
    Service -->|Featured layouts| MC[Minecraft services]
    Sync[Catalog sync] --> PF
    Sync -->|Publish complete scan| Disk
    Watchers[Watchers] --> Service
    Watchers --> Bus[Event bus]
    Bus --> SSE[SSE hub and replay journal]
    Bus --> Hooks[Webhook queue]`)}

${table(["Question", "Start here"], [
    ["Which handlers run first?", source("Express entry point", "src/index.js") + " mounts the public index before optional OpenAPI validation and protected Marketplace routes."],
    ["Where do the filters run?", source("Catalog offer index", "src/services/catalogOfferIndex.js") + " filters local cards. " + source("Advanced search", "src/services/advancedSearchService.js") + " combines PlayFab filters with local checks."],
    ["Where are items assembled?", source("Marketplace service", "src/services/marketplaceService.js") + " joins item references, prices and reviews. " + source("Availability", "src/services/availabilityService.js") + " evaluates time windows."],
    ["Who controls upstream load?", source("PlayFab transport", "src/utils/playfab.js") + " reuses sessions. The " + source("upstream guard", "src/services/playfabUpstreamGuard.js") + " schedules calls by title and endpoint."],
    ["How do changes reach clients?", source("SSE hub", "src/services/sseHub.js") + " and " + source("webhook dispatcher", "src/services/webhookDispatcher.js") + " subscribe to the same event bus."]
])}

## What survives a restart?

**Catalog snapshots and checkpoints** live in ${code("CATALOG_INDEX_DIRECTORY")} or ${code("src/data/catalog-index")}. The ${source("index store", "src/services/catalogIndexStore.js")} keeps serving the previous snapshot while a scan builds its replacement. Check ${op("GET", "/marketplace/coverage")} for the active snapshot and sync progress.

**Registries and event history** use local files. Persist the title and creator registries, webhook registrations, watcher state and SSE journal with the application data volume. Protect the volume because webhook registrations can contain signing secrets.

**In-memory state** includes the JWT cache, PlayFab sessions, request caches, active SSE connections and queued webhook deliveries. Each process owns its own event bus. When running multiple instances, plan which instance runs watchers and where reconnecting consumers read the journal.

See ${page("Runtime Data Flow", "Runtime-Data-Flow")} for cache and retry behavior or ${page("Events and Webhooks", "Events-and-Webhooks")} for replay and delivery.`
    };
}

function runtimeFlow({code, fence, op, page, signIn, source, table}) {
    return {
        id: "Runtime-Data-Flow",
        title: "Runtime Data Flow",
        summary: "Trace a details request and determine why a result may differ from the public index.",
        body: `## Follow an item lookup

${fence("mermaid", `sequenceDiagram
    participant C as Client
    participant A as Express
    participant D as Details controller
    participant S as Marketplace service
    participant P as PlayFab
    C->>A: GET details with Bearer JWT
    A->>D: Validated alias, item ID and query
    alt Cached details and normal read
        D->>D: Reuse saved response
    else Cache miss or fresh read
        D->>S: Resolve title alias
        alt fresh=true
            S->>P: Catalog/GetItem
        else Normal read
            S->>S: Check item cache
            opt Missing item
                S->>P: Catalog/GetItems
            end
        end
        S-->>D: Project item and requested expansions
    end
    D-->>C: 200 with JSON or 304 for a matching ETag`)}

The ${source("details controller", "src/controllers/marketplace/detailsController.js")} reads the validated ${code("fresh")} flag. A fresh request bypasses the response cache, retrieves the current base item and sets ${code("Cache-Control: no-store")}. Price and reference lookups have separate caches.

## Revalidate a response

After ${signIn}, try this with curl 7.84 or later. It reads the first response's ETag and sends it back on the same request.

${fence("bash", String.raw`PATH_PART='/marketplace/latest/prod?count=1'
ETAG=$(api "$PATH_PART" -o /dev/null -w '%header{etag}')
if [[ -n "$ETAG" ]]; then
  api "$PATH_PART" -o /dev/null -w 'HTTP %{http_code}\n' \
    -H "If-None-Match: $ETAG"
fi`)}

A matching representation can produce HTTP 304 with an empty body. Keep the previous body when revalidating cacheable reads. For ${op("GET", "/marketplace/latest/{alias}", "latest items")} and item details, the ${source("ETag middleware", "src/middleware/etag.js")} compares the tag after the handler obtains the result.

## Investigate a difference

${table(["Symptom", "What to inspect"], [
    ["Browse has older metadata", op("GET", "/marketplace/coverage", "Coverage") + " reports the snapshot ID, import horizon and latest sync attempt. The scanner reads the prod alias."],
    ["Details has a different title", "Check the alias, returned item ID and locale. Native search selects a localized string. Details preserves the title map."],
    ["A discount expired", op("GET", "/marketplace/availability/{alias}/{itemId}", "Availability") + " reevaluates active stores even when store metadata is cached. Browse uses the catalog price."],
    ["Requests slow down", op("GET", "/health", "Health") + " reports upstream checks and PlayFab guard metrics. Look for queued work, throttling or an open circuit."]
])}

## Understand retries and recovery

1. The ${source("transport", "src/utils/playfab.js")} shares in-flight reads and uses a per-title lock when renewing PlayFab sessions. A retryable upstream 401 clears that title's session before another attempt.
2. The ${source("guard", "src/services/playfabUpstreamGuard.js")} tracks cooldowns and repeated 429 or 503 responses. An open circuit temporarily rejects work. Back off before retrying.
3. The ${source("partition scanner", "src/services/catalogPartitionScanner.js")} checkpoints progress. An unfinished import leaves the existing snapshot available. Check ${code("sync.lastError")} and ${code("sync.pendingPartitions")} before restarting a scan.

For a reproducible request sequence, see ${page("Catalog Recipes", "Catalog-Recipes")}.`
    };
}

function eventsAndWebhooks({code, fence, op, page, signIn, source, table}) {
    const groups = [
        ["Items", "item."],
        ["Marketplace Pass", "marketplace.pass."],
        ["Realms Plus", "realms.plus."],
        ["Sales", "sale."],
        ["Title comparison", "catalog.dev."],
        ["Prices", "price."],
        ["Creators", "creator."],
        ["Featured content", "featured.content."]
    ];
    const rows = groups.map(([label, prefix]) => [
        label, EVENT_NAMES.filter(name => name.startsWith(prefix)).map(name => code(name)).join(", ")
    ]);
    return {
        id: "Events-and-Webhooks",
        title: "Events and Webhooks",
        summary: "Subscribe to catalog changes, resume a stream and verify webhook deliveries.",
        body: `## Listen for changes

Use server-sent events (SSE) for a long-lived connection with replay. Use webhooks when your service can accept inbound HTTP requests. Both receive changes from the same watchers.

1. For the example below, set ${code("ENABLE_ITEM_WATCHER=true")} and ${code("ENABLE_PRICE_WATCHER=true")} in the server configuration and restart the service.
2. Follow the ${signIn} steps. ${op("GET", "/events/stream")} accepts a Bearer JWT. Enabling ${code("EXPOSE_SENSITIVE_EVENT_FIELDS")} restricts the stream to admins.
3. Check both watchers and open the stream. Stop it with Ctrl+C.

${fence("bash", `api /health | jq '.watchers | {itemWatcher, priceWatcher}'
listen_changes() {
  api /events/stream --no-buffer --get \\
    --data-urlencode 'events=item.created,price.changed' \\
    --data-urlencode 'heartbeatMs=15000' "$@"
}
listen_changes`)}

Expect a ${code("ready")} event and a heartbeat comment every 15 seconds. Each catalog event carries a JSON object with ${code("event")} and ${code("data")}. If only heartbeats arrive, check whether a matching change occurred after connecting. If output arrives in bursts, disable proxy buffering for the stream.

## Resume after a disconnect

${table(["Request header", "What you receive before ready"], [
    ["None", "No history. The connection starts with live updates."],
    [code("Last-Event-ID: 0"), "All matching changes still retained."],
    [code("Last-Event-ID: <saved-id>"), "Matching changes after the saved ID. An unknown ID produces " + code("replay-gap") + " followed by matching retained changes."]
])}

${fence("bash", `listen_changes -H 'Last-Event-ID: 0'`)}

Save each ID after processing the corresponding change. The ${code("ready")} ID marks the latest journal position after replay. Keep a separate checkpoint for each filter set. After a gap, refresh your local state from the catalog and reconcile buffered changes by ID. Events ending in ${code(".snapshot")} are live only and carry no journal ID.

The ${source("journal", "src/services/eventJournal.js")} retains up to seven days of changes with a 128 MiB size budget. Preserve the journal and its append log together across restarts. The ${source("SSE hub", "src/services/sseHub.js")} returns HTTP 429 at the per-client limit and 503 at the global limit. Close stale connections and back off before reconnecting.

## Select events

${table(["Feed", "Event names"], rows)}

Use exact names from the ${source("event registry", "src/config/eventNames.js")}. The ${source("stream controller", "src/controllers/eventsController.js")} drops unknown names. An empty set removes the event filter. A ${code("creatorName")} filter matches names case-insensitively and selects entire events. See ${page("Configuration", "Configuration")} for watcher switches and intervals.

## Register a receiver

All webhook routes require an admin JWT. Use a public HTTPS endpoint under your control. The ${source("target validator", "src/utils/webhookTarget.js")} rejects embedded credentials and private or local addresses.

1. Use ${op("POST", "/webhooks")} with ${code("active=false")}, a receiver URL, an explicit ${code("events")} array and a random, nonempty ${code("secret")} shared with the receiver. Set ${code("filters.creators")} to narrow delivery by creator.
2. Verify the registration with ${op("GET", "/webhooks")}. The ${source("registry", "src/services/webhookService.js")} stores and returns URLs and secrets. Limit terminal output to the fields below.
3. Confirm the receiver verifies signatures before enabling ${code("active")} through ${op("PATCH", "/webhooks/{id}")}. The separate ${op("POST", "/webhooks/{id}/test", "delivery check")} sends a real ${code("webhook.test")} request even for an inactive registration. Inspect ${code("ok")} and ${code("status")} in its response.

${fence("bash", `api /webhooks | jq 'map({id, active, events})'`)}

## Verify each delivery

Generic JSON deliveries include ${code("id")}, ${code("timestamp")}, ${code("event")} and ${code("data")}. The dispatcher sends ${code("X-View-Event")} and ${code("X-View-Delivery")}. With a secret, it adds ${code("X-View-Signature")} containing ${code("sha256=")} followed by a lowercase hex HMAC. Verify the exact request bytes before parsing the JSON. Discord deliveries use a different body format and the same signing rule.

${fence("js", `const {createHmac, timingSafeEqual} = require("node:crypto");

function verifyDelivery(rawBody, signature, secret) {
  if (!Buffer.isBuffer(rawBody) || !secret || typeof signature !== "string") {
    return false;
  }
  const digest = createHmac("sha256", secret).update(rawBody).digest("hex");
  const expected = Buffer.from("sha256=" + digest);
  const received = Buffer.from(signature);
  return received.length === expected.length && timingSafeEqual(expected, received);
}`)}

Use the verified body's delivery ID to deduplicate generic requests. Return a 2xx response after recording the delivery. The ${source("dispatcher", "src/services/webhookDispatcher.js")} keeps the same ID when retrying network errors, HTTP 429 and 5xx responses. It allows five retries by default. The queue lives in memory, so a restart or overflow can lose deliveries. Use SSE replay or refresh the catalog to recover missing changes.`
    };
}

function guidePages(helpers) {
    return [gettingStarted, catalogRecipes, security, architecture, runtimeFlow, eventsAndWebhooks]
        .map(build => build(helpers));
}

module.exports = {guidePages};
