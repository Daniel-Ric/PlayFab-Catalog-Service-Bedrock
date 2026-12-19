"use strict";

const {EVENT_NAMES} = require("../../../src/config/eventNames");

const watchers = [
    ["Catalog items", "ITEM", "itemWatcher", "30 s", "10 s"],
    ["Content revisions", "CONTENT_UPDATE", "contentUpdateWatcher", "30 s", "10 s"],
    ["Subscriptions", "SUBSCRIPTION", "subscriptionWatcher", "5 min", "10 s"],
    ["Sales", "SALES", "salesWatcher", "30 s", "10 s"],
    ["Prices", "PRICE", "priceWatcher", "30 s", "10 s"],
    ["Creator rankings", "TRENDING", "trendingWatcher", "1 min", "30 s"],
    ["Creator partners", "CREATOR_PARTNER", "creatorPartnerWatcher", "6 h", "1 min"],
    ["Featured content", "FEATURED_CONTENT", "featuredContentWatcher", "6 h", "1 min"],
    ["Environment comparison", "DEV_COMPARISON", "devComparisonService", "6 h", "5 min"]
];

function watcherReference({code, fence, op, page, slug, source, table}) {
    const link = name => page(name, "Watcher-Reference", slug(name));
    const switches = watchers.map(([name, key]) => [
        link(name), code("ENABLE_" + key + "_WATCHER"),
        key === "DEV_COMPARISON" ? "On" : key === "CONTENT_UPDATE" ? "Follows items" : "Off"
    ]);
    const intervals = watchers.map(([name, key, file, interval, minimum]) => [
        source(name, "src/services/" + file + ".js"),
        code(key + (["TRENDING", "DEV_COMPARISON"].includes(key) ? "" : "_WATCH") + "_INTERVAL_MS"),
        interval + " / " + minimum
    ]);
    return {
        id: "Watcher-Reference",
        title: "Watcher Reference",
        summary: "Choose a polling schedule and understand which changes a watcher can recover after a restart.",
        body: `## Select the producers

The ${source("server entry point", "src/index.js")} starts watchers after the HTTP listener opens. Set the desired switches before startup and restart to apply changes. Multiple processes can observe the same change independently. Assign each feed to one process and keep its state on a persistent volume.

${table(["Producer", "Switch", "When unset"], switches)}

Use the literal string ${code("true")} to enable an opt-in watcher. Environment comparison runs unless explicitly set to ${code("false")}. Set ${code("ENABLE_CONTENT_UPDATE_WATCHER=false")} to run the item watcher alone. The table shows code defaults for absent settings. Existing deployments may have explicit values from setup.

### Polling intervals

Set intervals in milliseconds. Each producer name links to the implementation. Shorter values raise upstream load and can increase skipped polls.

${table(["Producer", "Interval setting", "Default / minimum"], intervals)}

The first eight producers start a run immediately. Their ${source("shared runner", "src/utils/watcherRun.js")} skips a tick if its previous run is still in progress. A failed poll normally waits for the next tick. Short intervals are raised to the listed minimum. Environment comparison uses a different scheduler and falls back to six hours if configured below five minutes.

### Choose the title

Most feeds try ${code("FEATURED_PRIMARY_ALIAS")}, using ${code("DEFAULT_ALIAS")} when the first is unset. If the chosen alias cannot resolve, they fall back to ${code("TITLE_ID")} or ${code("20CA2")}. Subscriptions fall back to ${code("prod")}. Environment comparison resolves three fixed aliases. Confirm the local registry with ${op("GET", "/titles")} before diagnosing an empty feed.

## Catalog items

The main poll compares projected item fields with saved hashes. Its first run emits ${code("item.snapshot")} for the fetched rows. A cold start uses a limited sample. With saved state, the watcher also checks for creations and updates since the previous scan. The snapshot can cover only part of the title.

* A normal scan requests 200 items per page with a default ceiling of 10,000. Initial sampling defaults to 600 items. Adjust ${code("ITEM_WATCH_ITEMS_PER_REQUEST")}, ${code("ITEM_WATCH_MAX_ITEMS")} and ${code("ITEM_WATCH_BOOTSTRAP_MAX_ITEMS")} separately.
* A second timer checks start and creation dates once bootstrap finishes. ${code("ITEM_CREATED_WATCH_INTERVAL_MS")} defaults to 15 seconds with a 10-second floor. Its lookback covers at least ten minutes and the configured overlap. The main scan has a separate 24-hour creation lookback by default.
* Both paths serialize state updates and share a flag recording whether a creation was reported. Persist ${code("itemWatcherState.json")} and its ${code(".cursor.json")} companion together. Override the base path with ${code("ITEM_WATCH_STATE_FILE")}.

### Cursor recovery

The item and content watchers each have a ${source("scan cursor", "src/utils/watcherCursor.js")}. A normal scan looks back 15 minutes from the last committed scan start. A reconciliation widens the window to seven days by default, initially and every six hours. Fresh installations take the bootstrap path before incremental scanning.

${table(["Setting", "Purpose"], [
    [code("WATCHER_OVERLAP_MS"), "Revisit late catalog updates. The minimum is one minute."],
    [code("WATCHER_RECONCILE_LOOKBACK_MS"), "Choose the wider lookback. It covers at least the shared overlap."],
    [code("WATCHER_RECONCILE_INTERVAL_MS"), "Set how often the wider scan becomes due."],
    [code("ITEM_WATCH_OVERLAP_MS"), "Increase overlap for item changes."],
    [code("CONTENT_UPDATE_WATCH_OVERLAP_MS"), "Increase overlap for content revisions."]
])}

The cursor advances after state persistence. An interrupted scan can repeat observations that were already emitted. Preserve stable item and revision keys in downstream storage.

## Content revisions

This watcher compares pack identities, content variants, game and client versions, and total content size. A first observation establishes a baseline. Older modification timestamps are ignored.

1. Complete evidence such as a new pack version can trigger immediate detection. Ambiguous changes stay pending. A later poll rechecks pending IDs in groups of five.
2. Confirmation normally needs a stable result for at least 30 seconds or one polling interval, whichever is longer. After at least two minutes or one interval, a complete but fluctuating observation can qualify. Missing evidence still prevents confirmation. A failed confirmation leaves the pending entry for another poll.
3. Related changes with the same pack identity can update a release for 20 minutes after its last change, up to two hours from its start. Group by ${code("release.id")} and keep the latest ${code("release.sequence")}.

Persist ${code("contentUpdateWatcherState.json")} and its cursor. ${code("CONTENT_UPDATE_WATCH_STATE_FILE")} selects the state path. The observation log under ${code("catalog-index/content-update-observations.json")} records detection decisions separately from the SSE journal.

## Subscriptions

A single watcher refreshes Marketplace Pass and Realms Plus. It saves the fetched lists and the active IDs for each program in ${code("subscriptionWatcherState.json")}. Override this location with ${code("SUBSCRIPTION_WATCH_STATE_FILE")}.

* Each successful list fetch emits a snapshot. A cold start suppresses initial change notifications. A saved membership set allows the first successful run after a restart to report transitions.
* A one-second timer checks known membership windows. A due boundary triggers the shared runner, which evaluates saved dates before refreshing the lists. A tagged offer is active from its start up to, but excluding, its end.
* A transient failure for one program preserves its previous list while the other program can refresh. If neither refresh succeeds, the run reports an error. Verify current state with ${op("GET", "/marketplace/marketplace-pass/{alias}", "Marketplace Pass")} or ${op("GET", "/marketplace/realms-plus/{alias}", "Realms Plus")}.

## Sales

The sales watcher builds an active-store map from store metadata, references and item details. Its hash includes the sale summary, item IDs and sorted currency amounts. A change to an item's descriptive text alone may leave that hash unchanged.

On first use it emits a snapshot. Later runs compare against ${code("salesWatcherState.json")} or ${code("SALES_WATCH_STATE_FILE")}. An unexpired store must disappear twice in succession before removal. An elapsed end date allows immediate removal. The missed-poll counter is in memory and resets on restart.

Store reads use ${code("STORE_CONCURRENCY")} with a default of four. Item detail batches default to 100 IDs and inherit store concurrency unless ${code("SALES_WATCH_ITEM_CONCURRENCY")} is set. If an event repeats after a write failure, compare the store ID, action and resulting item prices before applying it again.

## Prices

The price watcher takes the first ${code("PRICE_WATCH_MAX_STORES")} stores, defaulting to 50. It sorts currency and amount pairs before hashing each observed price list. If the same item occurs in multiple stores, the last differing signature wins. Store order can affect this result.

The first populated run establishes an in-memory baseline. Only IDs present in both maps can produce ${code("price.changed")}. An empty store response keeps the previous map. A restart loses it. Read ${op("GET", "/marketplace/availability/{alias}/{itemId}", "availability")} for current amounts and active store windows.

## Creator rankings

Every successful poll publishes ${code("creator.trending")}, even if the order is unchanged. The score counts watchable items by creator in the creation-date window. Missing names count under ${code("Unknown")}. By default the watcher scans up to three pages of 200 rows covering 24 hours and returns 20 leaders.

Tune ${code("TRENDING_WINDOW_HOURS")}, ${code("TRENDING_PAGES")}, ${code("TRENDING_PAGE_TOP")} and ${code("TRENDING_TOP_N")} together. A failed scan leaves the last in-memory ranking unchanged. After a restart the next successful poll builds it again.

## Creator partners

The ${source("creator registry service", "src/services/creatorRegistryService.js")} reads partner configuration, enriches images and saves ${code("creators.json")}. The first successful sync in each process emits a snapshot. Later polls report additions, removals and changes to display names, normalized creator names or image URLs.

A failed sync logs a debug message and still updates the run timestamp. If a partner seems absent, inspect ${op("GET", "/creators")} and the sync logs before relying on the timestamp.

## Featured content

The watcher parses a featured layout and records distinct item IDs, sanitized entries and a signature in ${code("featuredContentState.json")}. Override the location with ${code("FEATURED_CONTENT_WATCH_STATE_FILE")}. The first successful capture is silent.

Later captures compare each shared ID with the saved item and layout context. Moving a row or component index alone does not trigger an item change. One capture can emit separate additions, removals and updates. If fetching or saving fails, the next poll can compare against the previous baseline again.

## Environment comparison

The comparison service scans ${code("prod")}, ${code("dev")} and ${code("stage")} in parallel using ascending IDs. It groups by offer ID with a friendly-ID fallback and compares title sets. Empty results, invalid ordering or a failed scan retain the last complete comparison.

* The first complete comparison establishes a baseline. The first addition of staging coverage also suppresses initial stage findings.
* The service writes ${code("devComparisonState.json")} with pending findings before emission. After sending them it saves the cleared list. A restart between those writes can replay the same ${code("comparison.changeId")}.
* The next timer starts after a run finishes. On startup a recent complete comparison delays scanning until due, while pending events can flush immediately. ${op("GET", "/marketplace/dev-comparison")} returns HTTP 503 until a complete comparison exists.

## Diagnose a stalled feed

Use the ${page("Bash helper", "Getting-Started", "sign-in-from-bash")} with ${op("GET", "/health")}. Default state filenames above are relative to ${code("src/data/")}.

${fence("bash", `api /health | jq '{
  polls: [.watchers | to_entries[] | {
    name: .key, status: .value.status, running: .value.running,
    inFlight: .value.inFlight, elapsedMs: .value.msSinceLastRun,
    durationMs: .value.lastDurationMs, intervalMs: .value.configuredIntervalMs
  }],
  itemCreatedLane
}'`)}

Compare elapsed time with the configured interval. The ${source("health controller", "src/controllers/healthController.js")} marks a poll stale after four configured intervals when a previous run time is available. If duration exceeds the interval, inspect upstream throttling before increasing polling frequency. If a producer is healthy and events are missing, check the filters and replay rules in ${page("Event Reference", "Event-Reference")}.`
    };
}

function eventReference({code, fence, op, page, source, table}) {
    const descriptions = {
        "item.snapshot": "Recent rows observed at bootstrap. Each entry is a projected item.",
        "item.created": "Newly observed creations. Each entry is a projected item.",
        "item.updated": "Item metadata changes. Each entry has an ID, a possibly missing prior item and the current item.",
        "item.content.updated": "Pack, content or version changes. Each entry includes revision evidence and release metadata.",
        "sale.snapshot": "First active store map when no saved baseline exists.",
        "sale.update": "Created, updated or deleted sales with item-level differences.",
        "price.changed": "An existing item has a different price signature in the sampled stores.",
        "catalog.dev.updated": "A new or changed difference between production and development or staging.",
        "creator.trending": "Current creator leaderboard for the sampled creation window.",
        "creator.partners.snapshot": "Complete partner list from the first successful sync in a process.",
        "creator.partners.updated": "New, removed or changed partner records plus both lists.",
        "featured.content.added": "IDs newly present in the layout and their current details.",
        "featured.content.removed": "IDs absent from the new layout and their prior details.",
        "featured.content.updated": "Shared IDs whose item or layout context changed."
    };
    for (const prefix of ["marketplace.pass", "realms.plus"]) {
        descriptions[prefix + ".snapshot"] = "Fetched program list with membership windows for each item.";
        descriptions[prefix + ".added"] = "Projected items entering active membership.";
        descriptions[prefix + ".removed"] = "Projected items leaving active membership.";
        descriptions[prefix + ".updated"] = "Changed items present in both fetched lists, with before and after values.";
    }
    const names = EVENT_NAMES.filter(name => !name.endsWith(".snapshot"));
    const group = prefix => table(["Event", "Data"], EVENT_NAMES.filter(name => name.startsWith(prefix)).map(name => {
        if (!descriptions[name]) throw new Error("Missing event description for " + name);
        return [code(name), descriptions[name]];
    }));
    return {
        id: "Event-Reference",
        title: "Event Reference",
        summary: `Decode all ${EVENT_NAMES.length} registered events and resume processing after a stream interruption.`,
        body: `## Read the envelope

The ${source("event registry", "src/config/eventNames.js")} contains ${names.length} replayable changes and ${EVENT_NAMES.length - names.length} live snapshots. Open ${op("GET", "/events/stream")} using the ${page("streaming example", "Events-and-Webhooks")}. For HTTP callbacks see ${page("Webhook Delivery", "Webhook-Delivery")}.

${fence("text", `id: 1750000000000-00000000-0000-4000-8000-000000000001
event: creator.trending
data: {"event":"creator.trending","data":{"ts":1750000000000,"periodHours":24,"leaders":[{"creator":"Example Studio","score":3}]}}`)}

This illustrative SSE frame ends with a blank line. Parse the JSON inside the SSE data field. The inner ${code("data")} is the producer payload described below. A generic webhook places the same type of payload under its own ${code("data")} field. Every producer supplies ${code("ts")} in Unix milliseconds. The SSE record ID and webhook delivery ID are independent.

## Item events

${group("item.")}

Each payload has ${code("count")} and ${code("items")}. Use ${code("items[].id")} as the catalog key. The ${source("item projector", "src/utils/projectors.js")} includes friendly ID, title, description, creator name, price, dates, images, rating, tags, platforms, language count, pack identity, ETag and a sanitized ${code("rawItem")} under default settings. A false ${code("snapshotComplete")} means the producer has not confirmed completeness. Missing fields may require a separate ${op("GET", "/marketplace/details/{alias}/{itemId}", "details lookup")}.

### Interpret an update

Use ${code("before")} and ${code("after")} for both update events. A first observation can have a null ${code("before")} in ${code("item.updated")}. A content update carries these additional fields.

${table(["Field", "Consumer behavior"], [
    [code("changes[]"), "Inspect each kind, key and before/after pair. Kinds include pack, content and property."],
    [code("detection"), "Read the reasons and mode. Modes are immediate, confirmed and bounded-wait."],
    [code("release.id"), "Group observations belonging to one content release."],
    [code("release.sequence"), "Keep the highest sequence for a release. The first action is new, subsequent actions are amend."],
    [code("release.changes"), "Compare the current revision with the start of the release. Top-level changes cover the latest transition."],
    [code("verification"), "Optional additional evidence for certain binary changes. Handle absence explicitly."]
])}

For example, to extract a release key from a JSON envelope saved on standard input, pass one decoded event at a time to jq.

${fence("bash", `jq -c 'select(.event == "item.content.updated") | .data.items[] |
  {itemId: .id, releaseId: .release.id, sequence: .release.sequence,
   action: .release.action, reasons: .detection.reasons}'`)}

## Subscription events

${group("marketplace.pass.")}

${group("realms.plus.")}

Each payload includes ${code("subscription")} with ${code("key")}, ${code("label")} and ${code("tag")}, plus ${code("count")} and ${code("items")}. The ${source("program definitions", "src/utils/marketplaceSubscriptions.js")} use ${code("marketplacePass")} with tag ${code("csb")} and ${code("realmsPlus")} with tag ${code("realms_plus")}.

Each projected item adds ${code("subscription.active")}, ${code("startDate")} and ${code("endDate")} inside its membership object. Updated entries contain ${code("id")}, ${code("before")} and ${code("after")}. An item can enter or leave membership as time passes without an edit. Apply the event action to the membership set. A removal may carry a previous representation of the item.

## Stores and prices

${group("sale.")}

${group("price.")}

A sale payload includes a ${code("sales")} map keyed by store ID. ${code("stores")} counts active stores and ${code("totalItems")} counts current store item occurrences. ${code("count")} and ${code("itemsPerCreator")} describe the emitted ${code("items")} list. In an update that list contains only changed entries.

* Each ${code("changes[]")} entry in a sale update contains ${code("storeId")}, ${code("type")}, ${code("before")}, ${code("after")} and ${code("items")}. The type is ${code("created")}, ${code("updated")} or ${code("deleted")}. The absent side is null. A store metadata change can leave its changed item list empty.
* Sale items include ${code("id")}, ${code("prices")}, a sale summary and a detail availability marker. ${code("__saleChangeType")} identifies the item action. Key entries by both sale and item ID.
* Price events contain ${code("changes[]")} with ${code("itemId")}, ${code("ts")}, ${code("from")} and ${code("to")}. The last two values are hashes. Refresh ${op("GET", "/marketplace/availability/{alias}/{itemId}", "availability")} for numeric amounts, currency identifiers and active stores.

## Environment comparison

${group("catalog.dev.")}

The payload has ${code("creatorName")} and a ${code("comparison")} object. Group findings by ${code("environment")} and ${code("offerId")}. Deduplicate repeated sends by ${code("changeId")}. The comparison contains ${code("comparedAt")}, ${code("change")} and ${code("kind")}.

${table(["Kind", "Evidence"], [
    [code("dev-only"), "The offer appears in dev without a production match."],
    [code("stage-only"), "The offer appears in stage without a production match."],
    [code("name-different"), "Compare prodNames with devNames or stageNames in the matching environment."]
])}

Inspect ${code("prod")}, ${code("dev")} and, where present, ${code("stage")} for the matching items. The change is ${code("detected")} or ${code("changed")}. When a finding disappears, refresh ${op("GET", "/marketplace/dev-comparison")} to reconcile your list. There is no separate resolution event.

## Creators and featured content

${group("creator.")}

The ranking has ${code("periodHours")} and ${code("leaders[]")} with a creator and numeric score. Partner snapshots contain ${code("titleId")}, ${code("count")} and ${code("partners")}. Partner updates carry ${code("addedPartners")}, ${code("removedPartners")} and ${code("changedPartners")}, their ID lists and counts, plus the previous and current partner lists. Each changed partner has an ID and both versions.

${group("featured.")}

Featured events carry ${code("titleId")}, ${code("count")} and ${code("items")}. Each item has ${code("__featuredChangeType")} and ${code("featuredContext")} with page, row, component and index. Read ${code("addedItemIds")}, ${code("removedItemIds")} or ${code("changedItemIds")} for the selected action. Updates add ${code("changedItemChanges")} with before and after details. The outer payload retains previous and current layout entries, signatures and content.

## Filter without losing events

The ${source("stream parser", "src/controllers/eventsController.js")} accepts comma-separated, case-sensitive event names in ${code("events")}. It drops unknown names, so an entirely invalid list can leave the stream unfiltered. Webhook registration validates the names and accepts ${code("*")} for all registered types.

The ${source("creator matcher", "src/utils/eventPayload.js")} compares names case-insensitively. A matching name selects the whole event. A batch may still include unrelated creators. For SSE use ${code("creatorName")} and for webhooks use ${code("filters.creators")}. Multiple requested names match on any one.

${table(["Payload", "Where the matcher looks"], [
    ["Item and program changes", "Projected items, including both sides of updates."],
    ["Sale changes", "Changed items. A metadata-only change may have no matching names."],
    ["Price changes", "No creator information. A creator filter excludes this event."],
    ["Comparison and ranking", "Comparison item lists and leaderboard entries."],
    ["Partners and featured entries", "Changed entries and the wider previous and current lists. Recheck each item after delivery."]
])}

## Handle replay and slow consumers

${fence("mermaid", `flowchart TD
    Open[Connect] --> Cursor{Saved cursor}
    Cursor -->|None| Ready[Receive ready]
    Cursor -->|Zero or retained| Replay[Read matching retained changes]
    Cursor -->|Missing ID| Gap[Receive replay-gap]
    Gap --> Replay
    Replay --> Ready
    Ready --> Live[Process live events]
    Live --> Saved[Commit changes and cursor]
    Saved -->|Reconnect| Open`)}

1. Open a stream with ${code("Last-Event-ID")} set to the last fully processed ID for this filter set. The value ${code("0")} requests all retained changes. Omitting the header starts at the current position.
2. On ${code("replay-gap")}, the reason is ${code("cursor_not_retained")}. Buffer changes, rebuild a baseline using the relevant read endpoints, then reconcile the buffered updates. The journal cannot fill the missing range.
3. Apply matching changes in order. The ${code("ready")} frame carries the latest journal ID across all filters or ${code("0")} if empty. Save that position only after applying earlier frames. Changing filters can require a separate baseline.
4. Ignore heartbeat comments when updating the cursor. A snapshot has no new ID. Every other catalog event has a journal ID. Treat it as opaque.

The ${source("journal", "src/services/eventJournal.js")} sanitizes non-snapshot payloads before writing and streaming them. It merges the base file, normally ${code("src/data/events.json")}, with the appended ${code(".jsonl")} records. Retention is bounded by seven days and 128 MiB. Daily audit files contain metadata only. Back up the journal and its append log together.

The ${source("SSE hub", "src/services/sseHub.js")} allows 1,000 streams per process and 100 per identity by default. A JWT subject identifies the consumer, with an IP fallback. A blocked connection closes after 30 seconds without draining or when pending frames exceed 32 MiB. Move expensive processing off the reader and reconnect from the last committed ID.

See ${page("Watcher Reference", "Watcher-Reference")} for polling windows, first-run behavior and restart semantics.`
    };
}

function webhookDelivery({code, fence, op, page, source, table}) {
    return {
        id: "Webhook-Delivery",
        title: "Webhook Delivery",
        summary: "Build a signed receiver with a durable inbox, verify a registration and recover from delivery failures.",
        body: `## Decide what the receiver should accept

The ${source("dispatcher", "src/services/webhookDispatcher.js")} creates a delivery for each active registration matching an event. A retry reuses that delivery's ID and body. Two registrations for the same URL generate independent IDs. For downstream work, deduplicate both individual deliveries and repeated observations of the same catalog change.

${fence("mermaid", `sequenceDiagram
    participant W as Watcher
    participant Q as Dispatcher
    participant R as Receiver
    participant D as Inbox
    W->>Q: Emit catalog change
    Q->>R: POST signed JSON
    R->>R: Verify bytes and parse envelope
    R->>D: Insert unique delivery ID
    alt Saved or already recorded
        D-->>R: Commit
        R-->>Q: 204
    else Storage temporarily unavailable
        R-->>Q: 503
        Q->>R: Retry same delivery
    end`)}

### Generic requests

${table(["Value", "Meaning"], [
    [code("X-View-Delivery"), "A random 32-character hexadecimal ID. It matches the signed JSON id."],
    [code("X-View-Event"), "The event name, also present in the signed body."],
    [code("X-View-Signature"), "Present only when the registration has a nonempty secret."],
    [code("timestamp"), "An ISO timestamp assigned when the dispatcher creates the delivery."],
    [code("data"), "Producer-specific payload. Its ts is the producer time in Unix milliseconds for ordinary catalog events."]
])}

The signature covers the UTF-8 bytes of the exact JSON request body. It is ${code("sha256=")} followed by the lowercase hexadecimal HMAC-SHA256 digest. The headers themselves are outside the signature. Verify the raw bytes, then compare the event and ID headers with the signed values. Parsing and serializing first can change whitespace, escaping and key order.

### Discord requests

When ${code("vendor")} is ${code("discord")} or the URL contains a recognized Discord webhook path, the dispatcher formats a message with a username and text content. It limits the content to 1,800 characters. Signing, when configured, covers the formatted body. The receiver below expects the generic envelope. Use the generic format for automated processing that requires complete data.

## Implement a generic receiver

This CommonJS example uses Node.js 24, built-in SQLite and Express 5. Run it as a separate process behind an HTTPS reverse proxy. Keep the listener on loopback. Provision a private writable directory outside any public file tree, set ${code("RECEIVER_DB")} to an absolute database filename there and supply ${code("RECEIVER_SECRET")} through your secret manager. These two names belong to this example receiver.

${fence("js", String.raw`const express = require("express");
const {createHmac, timingSafeEqual} = require("node:crypto");
const {isAbsolute} = require("node:path");
const {DatabaseSync} = require("node:sqlite");

const secret = process.env.RECEIVER_SECRET;
const filename = process.env.RECEIVER_DB;
if (!secret || !filename || !isAbsolute(filename)) {
  throw new Error("Provide a receiver secret and absolute database path");
}

process.umask(0o077);
const database = new DatabaseSync(filename);
database.exec(
  "CREATE TABLE IF NOT EXISTS inbox (" +
  "id TEXT PRIMARY KEY, event TEXT NOT NULL, received INTEGER NOT NULL, " +
  "payload BLOB NOT NULL, processed INTEGER)"
);
const record = database.prepare(
  "INSERT INTO inbox (id, event, received, payload) VALUES (?, ?, ?, ?) " +
  "ON CONFLICT(id) DO NOTHING"
);

const app = express();
const raw = express.raw({type: "application/json", limit: "2mb", inflate: false});
app.post("/catalog", raw, (req, res) => {
  if (!Buffer.isBuffer(req.body)) return res.sendStatus(415);
  const signature = req.get("X-View-Signature") || "";
  if (!/^sha256=[0-9a-f]{64}$/.test(signature)) return res.sendStatus(401);
  const actual = Buffer.from(signature.slice(7), "hex");
  const expected = createHmac("sha256", secret).update(req.body).digest();
  if (!timingSafeEqual(expected, actual)) return res.sendStatus(401);

  let message;
  try {
    message = JSON.parse(req.body.toString("utf8"));
  } catch {
    return res.sendStatus(400);
  }
  if (typeof message?.id !== "string" || !/^[0-9a-f]{32}$/.test(message.id) ||
      typeof message.event !== "string" || !message.event ||
      message.id !== req.get("X-View-Delivery") ||
      message.event !== req.get("X-View-Event") ||
      !Number.isFinite(Date.parse(message.timestamp)) ||
      !message.data || typeof message.data !== "object" || Array.isArray(message.data)) {
    return res.sendStatus(400);
  }

  try {
    record.run(message.id, message.event, Date.now(), req.body);
    return res.sendStatus(204);
  } catch {
    res.set("Retry-After", "5");
    return res.sendStatus(503);
  }
});

app.use((error, req, res, next) => {
  const status = [400, 413, 415].includes(error.status) ? error.status : 500;
  res.sendStatus(status);
});
app.listen(8080, "127.0.0.1");`)}

Mount the raw body handler before any JSON parser. Preserve the request bytes and the three delivery headers through the proxy. The unique database key prevents two requests with the same ID from creating two work items. A duplicate receives a successful response even when the original acknowledgment was lost.

### Process the inbox

1. Use a single worker or an atomic claim mechanism to take unprocessed rows. Process them in small batches. Track the oldest pending receipt to detect a stalled worker.
2. Apply each change with a stable business key. For content revisions, use the item ID, release ID and sequence. For comparison events, use the comparison change ID. For price changes, refresh the current offer.
3. Mark the row processed after the downstream write succeeds. Where possible, commit both writes in a single transaction. For an external destination, pass an idempotency key it recognizes.
4. Keep a record of accepted IDs after purging payload bytes. This sample preserves IDs indefinitely. If you expire them, define a signed timestamp policy that also allows for delayed delivery and clock differences.

Use a separate inbox or a registration identifier in the key when implementing a multi-tenant receiver. Restrict access to the database. Test deliveries can contain the registered URL.

## Register and verify

All registry operations require an admin JWT. Follow ${page("Sign in from Bash", "Getting-Started", "sign-in-from-bash")} on the catalog instance. The ${source("target validator", "src/utils/webhookTarget.js")} checks the URL when creating or changing it and before sending. Use a public HTTPS address you control. Embedded credentials, local hostnames and private or local address records are rejected.

${table(["Operation", "Effect"], [
    [op("POST", "/webhooks"), "Create a registration. Explicitly disable it while checking the receiver."],
    [op("GET", "/webhooks"), "List registrations. Project only the fields needed for inspection."],
    [op("GET", "/webhooks/{id}"), "Inspect one registration by its persistent ID."],
    [op("POST", "/webhooks/{id}/test"), "Send one real request to the registered URL, including for an inactive registration."],
    [op("PATCH", "/webhooks/{id}"), "Change selected fields, activate delivery or pause new matches."],
    [op("DELETE", "/webhooks/{id}"), "Remove the saved registration."]
])}

### Create an inactive registration

The JSON below illustrates the request shape. Supply your actual URL and a nonempty, high-entropy secret through a protected client before submitting. Use the exact same secret at both ends. The example deliberately omits the secret.

${fence("json", JSON.stringify({
    url: "https://receiver.example.org/catalog",
    vendor: "generic",
    active: false,
    events: ["item.created", "item.content.updated"],
    filters: {creators: ["Example Studio"]}
}, null, 2))}

The ${source("registry", "src/services/webhookService.js")} defaults to active delivery and ${code("item.created")} when those fields are omitted. An explicit event array accepts 1–50 entries and supports ${code("*")}. An empty creator list removes the creator filter. Registrations and API responses include configured secrets and URLs.

${fence("bash", `api /webhooks | jq 'map({id, active, vendor, events,
  signed: ((.secret // "") | length > 0),
  creatorCount: ((.filters.creators // []) | length)})'`)}

### Confirm the end-to-end path

1. Check that the selected registration is inactive and shows ${code("signed=true")}. Confirm its destination in a protected session.
2. When authorized to send a real request, invoke the delivery check. It bypasses event matching and the normal queue. The ${source("controller", "src/controllers/webhookController.js")} reports ${code("ok")}, ${code("status")}, ${code("id")} and ${code("event")}. Check the receiver status in the JSON body.
3. Confirm exactly one inbox row for that delivery ID, with event ${code("webhook.test")}. Exclude these rows from business processing. The test data has a webhook ID and URL instead of a catalog payload.
4. Activate with ${code('{"active":true}')}. Check a real matching event against ${page("Event Reference", "Event-Reference")}. A successful delivery check alone cannot verify watcher settings or filters.

For secret rotation, accept both keys briefly at the receiver, update the registration, verify delivery and retire the old key after earlier queued attempts finish. Setting the secret to an empty string disables signing. Pausing or deleting a registration prevents new matches. Jobs already queued can still use the earlier registration.

## Understand retries and queue limits

${table(["Setting", "Default and effect"], [
    [code("WEBHOOK_CONCURRENCY"), "5 outstanding delivery jobs per process."],
    [code("WEBHOOK_TIMEOUT_MS"), "6,000 ms HTTP timeout, with a 1,000 ms minimum."],
    [code("WEBHOOK_MAX_RETRIES"), "5 retries after the original attempt. Zero disables dispatcher retries."],
    [code("WEBHOOK_RETRY_BASE_MS"), "500 ms exponential base, minimum 50 ms."],
    [code("WEBHOOK_RETRY_MAX_MS"), "30,000 ms maximum wait, minimum 1,000 ms."],
    [code("WEBHOOK_QUEUE_MAX"), "10,000 waiting jobs, minimum 100. Overflow removes the oldest queued jobs."]
])}

Any 2xx response completes delivery. Network errors during the HTTP call, 429 and 5xx responses permit retries. Other returned error statuses end that delivery. The dispatcher doubles the base for the first retry and adds random jitter. With defaults, the five nominal waits are 1, 2, 4, 8 and 16 seconds before jitter. A valid ${code("Retry-After")} in seconds or HTTP-date form can increase the delay up to the configured cap.

The sender limits request and response bodies to 2 MiB. Keep acknowledgments small. The queue and retry timers live in memory. An overload or restart can lose pending jobs. Concurrent deliveries and retries can arrive out of order. Use the retained SSE journal or refresh the relevant catalog state to close gaps. Use producer keys to reconcile across transports.

## Diagnose delivery failures

${table(["Symptom", "Next check"], [
    ["No request after activation", "Check the watcher, exact event name and creator filter. Price events have no creator field. Verify DNS and the public receiver address."],
    ["HTTP 401", "Check the shared secret, signature header and raw bytes. Look for an earlier JSON parser or a proxy rewriting the body."],
    ["HTTP 400 or 415", "Check the delivery and event headers, JSON content type and vendor. The generic receiver expects the structured envelope."],
    ["Success during verification only", "The check bypasses the subscription filters. Confirm a matching event arrived after activation."],
    ["Repeated deliveries", "Compare delivery IDs. Check for slow acknowledgments, multiple registrations or producer retries after a failed checkpoint."],
    ["Large events missing", "Inspect request sizes at both ends and proxy limits. Larger sender limits cannot be configured through the queue settings."]
])}

For producer-specific recovery behavior, see ${page("Watcher Reference", "Watcher-Reference")}.`
    };
}

function integrationPages(helpers) {
    return [watcherReference, eventReference, webhookDelivery].map(build => build(helpers));
}

module.exports = {integrationPages};
