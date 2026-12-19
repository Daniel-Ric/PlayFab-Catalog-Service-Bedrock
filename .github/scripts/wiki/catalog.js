"use strict";

const {schemaLink} = require("./schemas");

function catalogIndex({code, fence, op, page, source, table}) {
    return {
        id: "Catalog-Index",
        title: "Catalog Index",
        summary: "Build a public catalog view with stable pagination, precise filters and a visible freshness indicator.",
        body: `## Start with the snapshot

The four public reads use a local index of the ${code("prod")} title. They need no token or alias in the URL. A card contains a selection of display properties, localized titles and at most one image. Use ${page("Item Resolution", "Item-Resolution")} for full item data.

${table(["Read", "Use it for"], [
    [op("GET", "/marketplace/coverage"), "Decide whether to show results, an import notice or a stale-data warning."],
    [op("GET", "/marketplace/index-stats"), "Find the available scopes and primary categories across the snapshot."],
    [op("GET", "/marketplace/browse"), "Filter and sort cards, then follow a cursor within that result set."],
    [op("GET", "/marketplace/home"), "Populate six short discovery lists, optionally for one creator."]
])}

${fence("bash", `BASE=http://127.0.0.1:3000
curl -fsS "$BASE/marketplace/coverage" |
  jq '{status, reason, snapshotId, asOf, updatedAt,
       sync: (.sync | {status, pages, pendingPartitions, lastFullScanAt, lastError})}'
curl -fsS "$BASE/marketplace/index-stats" | jq '{scopes, categories}'`)}

**Read the published snapshot and the scan separately.** The top-level ${code("status")} describes what readers can use. The nested ${code("sync")} object describes the latest recorded import work. A partially finished scan can coexist with a complete published snapshot.

${table(["Snapshot status", "What it means for a client"], [
    [code("partial"), "During the first import, total is null and totalIsExact is false. Show a loading state even if the card list is empty."],
    [code("complete"), "The published snapshot is at most 26 hours old. A filtered total of zero is meaningful within that snapshot."],
    [code("stale"), "Publication was more than 26 hours ago. Counts remain exact for the saved data. Show the timestamp and inspect sync.lastError."]
])}

The ${code("asOf")} value records the scan horizon. The ${code("updatedAt")} timestamp records publication. Incremental scans can advance both while the last full scan is older. Check ${code("sync.lastFullScanAt")} when investigating missing offers. See ${page("Operations", "Operations")} for recovery steps.

## Pick the population

${table(["Scope", "Included rows"], [
    [code("marketplace"), "Default. Offers with content type " + code("MarketplaceDurableCatalog_V1.2") + "."],
    [code("persona"), "Character items with content type " + code("PersonaDurable") + "."],
    [code("server"), "Content types beginning with " + code("3PServerContent") + "."],
    [code("offers"), "Marketplace, persona and server offers together."],
    [code("raw"), "Other content types, including shell records. These are still projected cards."],
    [code("all"), "Every scope, subject to the archive filter."]
])}

The default selects current rows. Set ${code("archived=true")} to select only rows retained after a full scan stopped observing them. Use ${code("scope=all&archived=true")} to inspect the archive count shown under ${code("scopes.archive")}. Archive status alone cannot establish why an item disappeared.

## Combine filters

Filters apply together before sorting and pagination. Separate list values with commas. Preserve the spelling of tags, platforms, content types and contained pack types.

${table(["Parameter", "Match"], [
    [code("category"), "One primary category. Marketplace categories are addon, mashup, worldtemplate, resourcepack, skinpack and other. The world alias returns worldtemplate cards."],
    [code("packType"), "An exact contained pack identity type. A world containing a skin pack can match packType=skinpack while keeping its world category."],
    [code("contentTypes"), "Any of the exact content types supplied."],
    [code("pieceType") + " / " + code("excludePieceTypes"), "Match a persona subtype or exclude a list of subtypes. Case is ignored. Exclusion keeps rows with no subtype."],
    [code("q"), "Case-insensitive substring in titles, creator aliases or tags. Maximum 200 characters."],
    [code("creator") + " / " + code("creatorId"), "Normalized name or alias versus exact stored identifier. Both may be supplied."],
    [code("tag") + " / " + code("tagsAll"), "One tag or every tag in the list. Omit spaces after commas."],
    [code("platform"), "An exact entry in the card's Platforms array."],
    [code("free") + " / " + code("purchasable"), "free=true selects a zero catalog price. free=false removes that restriction. Either boolean for purchasable requires an explicit matching flag."],
    [code("minPrice") + " / " + code("maxPrice"), "Inclusive nonnegative bounds. An unknown price fails either bound."],
    [code("minRating") + " / " + code("maxRating") + " / " + code("minRatingCount"), "Inclusive bounds on average stars and minimum votes. Missing rating values count as zero."]
])}

**Example** · Build a list of highly rated packs with enough votes to make the ranking useful. The second request examines the mix of persona pieces on a single page.

${fence("bash", String.raw`curl -fsS -G "$BASE/marketplace/browse" \
  --data-urlencode category=skinpack \
  --data-urlencode minRating=4 --data-urlencode minRatingCount=50 \
  --data-urlencode sort=rating --data-urlencode limit=20 |
  jq '{matches: .meta.total, cards: [.items[] |
       {Id, Title, skins: .DisplayProperties.skinCount, Rating}]}'

curl -fsS -G "$BASE/marketplace/browse" \
  --data-urlencode scope=persona --data-urlencode limit=100 \
  --data-urlencode 'excludePieceTypes=persona_capes,persona_emote' |
  jq '[.items[] | (.DisplayProperties.pieceType // "unknown")]
      | group_by(.) | map({piece: .[0], count: length})'`)}

For facet counts, distinguish the current page, the whole snapshot and a filtered search. The second command groups the current page only. The index statistics count all current categories regardless of the browse filters. For tag, creator, content type and price facets on a search, see ${page("Search and Pagination", "Search-and-Pagination")}.

## Set dates and ordering

${table(["Range parameters", "Date used"], [
    [code("startDateFrom") + " / " + code("startDateTo"), "StartDate, falling back to CreationDate when absent."],
    [code("creationDateFrom") + " / " + code("creationDateTo"), "CreationDate on the catalog record."],
    [code("lastModifiedDateFrom") + " / " + code("lastModifiedDateTo"), "LastModifiedDate, which can include metadata edits."]
])}

Bounds are inclusive. Browse expands a date-only lower bound to midnight UTC and an upper bound to the final millisecond of that UTC day. For example, ${code("startDateFrom=2026-03-01&startDateTo=2026-03-31")} includes releases throughout March. Use explicit timestamps with a timezone on title-specific list routes, where the date parser treats a bare end date as midnight.

${table(["Sort", "Default order"], [
    [code("latest") + ", " + code("created") + ", " + code("modified"), "Newest first by release, creation or modification date. latest is the default."],
    [code("popular") + ", " + code("rating"), "Highest vote count or highest average first."],
    [code("trending"), "Highest positive change in rating count per hour first. The index updates its baseline after at least an hour between observations."],
    [code("price"), "Lowest first. Unknown prices stay last in either direction."],
    [code("title"), "Ascending English comparison, preferring the neutral title, then en-US and the first available value."]
])}

Set ${code("dir=asc")} or ${code("dir=desc")} to override the default. Equal values use ascending item ID. Home takes up to 12 cards from the first 240 candidates for each of ${code("latest")}, ${code("free")}, ${code("addons")}, ${code("skinpacks")}, ${code("popular")} and ${code("trending")}. It limits each creator to three cards per block unless you request one creator. Its trending block also requires positive growth measured within 26 hours.

## Keep a consistent result set

Start with ${code("limit")} between 1 and 1000, default 24. Save ${code("coverage.snapshotId")} beside the cards. Send ${code("pagination.nextCursor")} as ${code("cursor")} with the same filters, sort and limit. Stop when ${code("pagination.hasNext")} is false.

* **HTTP 400** can indicate invalid bounds, an unsupported scope or sort, or a cursor from another query. Discard the cursor when changing filters.
* **HTTP 409** means the requested snapshot is no longer available. A replaced snapshot remains readable for two minutes. Restart collection from the first page to avoid mixing revisions.

See the ${page("cursor example", "Catalog-Recipes", "get-the-next-page")}, ${source("card projection and filters", "src/services/catalogOfferIndex.js")}, ${source("pack classifier", "src/services/packType.js")} and ${source("snapshot store", "src/services/catalogIndexStore.js")}.`
    };
}


function searchAndPagination({code, fence, op, page, schema, signIn, source, table}) {
    return {
        id: "Search-and-Pagination",
        title: "Search and Pagination",
        summary: "Choose a search mode, page through filtered results and interpret totals, facets and partial scans.",
        body: `## Choose a search mode

Use the public ${page("Catalog Index", "Catalog-Index")} for a consistent view of the local production snapshot. For a particular title, follow ${signIn} and choose the alias from ${op("GET", "/titles")}. The examples use ${code("ALIAS=prod")}.

${table(["Task", "Operation", "Result"], [
    ["Search while typing", op("GET", "/marketplace/search/suggest/{alias}", "Suggestions"), "Grouped items, creators and keywords. Supply q and optionally count, default 8, maximum 20."],
    ["Find items by text", op("POST", "/marketplace/search/items/{alias}", "Item search"), "Compact summaries with lowercase id. Send search, language, filter, orderBy and select as strings."],
    ["Scope a query to one store", op("POST", "/marketplace/search/store/{alias}", "Store search"), "Same summary format. Include a store reference as shown in " + page("Item Resolution", "Item-Resolution", "inspect-a-sale") + "."],
    ["Combine catalog filters", op("POST", "/marketplace/search/advanced/{alias}", "Advanced search"), "Item records with Id plus facets. Use query.text, filters and a sort array."],
    ["Compare storefront languages", op("POST", "/marketplace/search/localized/{alias}", "Localized search"), "A separate item list and continuation token per language."],
    ["Check missing metadata", op("POST", "/marketplace/search/audit/{alias}", "Search audit"), "Issue counts and affected items for the scanned pages."],
    ["Maintain a keyword integration", op("GET", "/marketplace/search/{alias}", "Keyword search"), "Supply keyword and optionally creatorName. Without pagination the response is an array of up to 100 records."]
])}

## Keep each position with its query

Treat continuation tokens as opaque strings. Save the original alias, body and sorting with the position. Restart when any of them changes. A public cursor cannot resume a PlayFab search.

${table(["Request", "Where to read the next position", "Where to send it"], [
    ["Public browse", code("pagination.nextCursor"), "Query parameter " + code("cursor") + " with the same limit."],
    ["Item, store or audit", code("pagination.continuationToken"), "Body field " + code("continuationToken") + ". For item and store searches, count defaults to 24 and tops out at 50."],
    ["Localized", code('languages["de-DE"].pagination.continuationToken'), "Continue one language with its own token. Use the same search settings."],
    ["Advanced page", code("meta.nextPage"), "Query parameters page and pageSize. The first page is 1."],
    ["Advanced cursor", code("meta.continuationToken"), "Body field " + code("continuationToken") + " with mode set to cursor."],
    ["Legacy lists", "Numeric page or offset", "Use page with pageSize or skip with limit."]
])}

See the ${page("native search example", "Catalog-Recipes", "search-a-title")} for a second request using a ${schema("MarketplaceSearchResponse")}. The rest of this guide uses ${schema("AdvancedSearchRequest")} and highlights how the selected mode affects the numbers.

## Build a faceted result page

Use page mode when the UI needs numbered pages and consistent facet counts across those pages. The service fetches matching batches, applies local filters and sorting, builds facets and then slices the result. The configured ${code("ADV_SEARCH_MAX_BATCHES")} budget can limit how much it fetches. Interpret ${code("meta.total")} as the count within that fetched set.

${fence("bash", String.raw`ALIAS=prod
advanced() {
  api "/marketplace/search/advanced/$ALIAS$1" \
    -H 'Content-Type: application/json' --data-binary "$2"
}
QUERY='{
  "mode": "page",
  "query": {"text": "dragon"},
  "filters": {"contentKinds": ["world"], "priceAmounts": {"max": 990}},
  "sort": [{"field": "startDate", "dir": "desc"}]
}'
FIRST=$(advanced '?page=1&pageSize=12' "$QUERY") &&
  jq '{meta, priceBands: .facets.price, tags: .facets.tags[:5],
       matches: [.items[] | {Id, Title}]}' <<<"$FIRST"
NEXT=$(jq -r '.meta.nextPage // empty' <<<"$FIRST")
if [[ -n "$NEXT" ]]; then
  advanced "?page=$NEXT&pageSize=12" "$QUERY" | jq '{meta, ids: [.items[].Id]}'
fi`)}

The creator and tag facets each keep up to 50 entries. One item can contribute to several tags. Price bands cover 0–309, 310–619, 620–989, 990–1989, 1990–3989 and 3990 or more. Unknown prices contribute to none of these bands.

### Refine the query

${table(["Field in filters", "How to use it"], [
    [code("contentKinds") + " / " + code("packIdentityType"), "Select a primary kind such as world or skinpack, or require a contained pack type. These can give different results for bundles."],
    [code("tagsAny") + " / " + code("tagsAll"), "Pass an array for at least one match or for every tag."],
    [code("creatorName"), "Use the displayed creator name. Matching ignores case and surrounding whitespace. For registry aliases see " + page("Creator Analytics", "Creator-Analytics") + "."],
    [code("priceAmounts"), "Set inclusive min and max. Add currencyId to require that currency. An item without a matching price fails the currency filter."],
    [code("startDate") + ", " + code("creationDate") + ", " + code("lastModifiedDate"), "Supply an object with from or to using ISO timestamps with a timezone."]
])}

Unknown top-level, query or filter fields cause HTTP 400. To forward a language, a store, a select list or an upstream count, use cursor mode.

## Scan a bounded number of pages

Cursor mode limits upstream work per request. Set ${code("count")} to 1–50 rows per upstream page and ${code("cursorPages")} to the number of pages to combine, default 1. The server caps that number at 10 by default. Local filtering can remove the entire batch even when another token is available.

Reuse the ${code("advanced")} helper above. This example makes up to three requests, each asking for two upstream pages. Keep the last response in ${code("WINDOW")} for inspection.

${fence("bash", String.raw`BODY=$(jq '. + {mode:"cursor", count:25, cursorPages:2, language:"en-US"}' <<<"$QUERY")
for pass in 1 2 3; do
  WINDOW=$(advanced '' "$BODY") || break
  jq '{coverage, meta, ids: [.items[].Id]}' <<<"$WINDOW"
  jq -e '.meta.hasNext and (.meta.failure == null)' <<<"$WINDOW" >/dev/null || break
  NEXT=$(jq -er '.meta.continuationToken | strings | select(length > 0)' <<<"$WINDOW") || break
  jq -e --arg next "$NEXT" '.continuationToken != $next' <<<"$BODY" >/dev/null || break
  BODY=$(jq --arg next "$NEXT" '.continuationToken = $next' <<<"$BODY")
done`)}

* Compare ${code("meta.rawCount")} with ${code("meta.count")} to see how many rows survived local checks. Inspect ${code("meta.pagesScanned")} for the actual work. Facets and local sorting apply only to this response.
* A remaining token normally gives ${code("coverage.status=partial")}. A terminal response without a failure reports ${code("complete")}. The total remains null. Deduplicate IDs across responses and track seen tokens in a long-running collector.
* A failed first page returns an error. A later ${code("upstream_error")} or ${code("upstream_search_window")} can return earlier pages and a token for the interrupted position. Save the results, inspect the failure and narrow the query if it hit the upstream window. Stop on ${code("cursor_repeated")}.
* Check ${code("meta.selectSanitized")} when fields are missing. The supported selection names are contents, description, images, keywords, startDate and title.

## Check a translation

Localized search accepts up to eight languages and defaults to en-US and de-DE. A displayed title can fall back to a neutral or English value. To verify the presence of a specific language key, audit the matching items instead.

${fence("bash", String.raw`ALIAS=prod
api "/marketplace/search/audit/$ALIAS" -H 'Content-Type: application/json' \
  --data-binary '{"search":"dragon","languages":["de-DE"],"count":25,"maxPages":2}' |
  jq '{summary, pagination, missingGerman: [.items[] |
       select(.issues | index("missingTitle:de-DE")) | .item.id]}'`)}

An audit scans one page by default and up to ten per request. Only problematic rows appear in ${code("items")}. Compare ${code("summary.unhealthy")} with ${code("summary.scanned")}. Adding issue counts can count one item several times.

## Interpret legacy offsets

A paginated legacy request can carry the ${code("Deprecation: true")} response header. Page 3 at size 20 starts at zero-based offset 40. Choose one of these equivalent parameter pairs.

${fence("bash", String.raw`api "/marketplace/search/$ALIAS" -G --data-urlencode keyword=dragon \
  --data-urlencode page=3 --data-urlencode pageSize=20 | jq '{meta, coverage}'
api "/marketplace/search/$ALIAS" -G --data-urlencode keyword=dragon \
  --data-urlencode skip=40 --data-urlencode limit=20 | jq '{meta, coverage}'`)}

Page size defaults to 24 and is capped at 100. If mixed, skip overrides the start offset and limit overrides the length, up to 1000. A locally sliced array can provide an exact total. For ${code("legacy_raw_pagination")}, the upstream window precedes local checks. Expect a null total, ${code("totalIsExact=false")} and possibly a raw count. Avoid calculating the final page from that count.

Review the ${source("advanced search", "src/services/advancedSearchService.js")}, ${source("native search and audits", "src/services/marketplaceSearchService.js")} and ${source("legacy pagination", "src/middleware/pagination.js")} implementations.`
    };
}

function itemResolution({code, fence, op, page, schema, signIn, source, table}) {
    return {
        id: "Item-Resolution",
        title: "Item Resolution",
        summary: "Resolve catalog identifiers, reconcile batch results and check how stores and subscriptions affect an offer.",
        body: `## Identify the record

Follow ${signIn}. Keep the title alias with every ID. A title-local item ID identifies a particular record, a FriendlyId is an alternate lookup key and an offer ID helps ${page("compare environments", "Creator-Analytics", "compare-environments")}. A matching title alone cannot establish identity.

${table(["Input", "Operation", "Result shape"], [
    ["Item ID", op("GET", "/marketplace/details/{alias}/{itemId}", "Details"), "One top-level item with optional expansions."],
    ["Item ID", op("GET", "/marketplace/resolve/{alias}/{itemId}", "Resolve"), "One top-level item with direct references resolved when present."],
    ["FriendlyId", op("GET", "/marketplace/friendly/{alias}/{friendlyId}", "Friendly lookup") + " or " + op("GET", "/marketplace/resolve/friendly/{alias}/{friendlyId}", "resolve friendly"), "One top-level item with the same direct reference lookup."],
    ["Several identifiers", op("POST", "/marketplace/resolve/batch/{alias}", "Resolve batch"), "An items array and request metadata. Match by Id or AlternateIds."],
    ["Item ID", op("GET", "/marketplace/availability/{alias}/{itemId}", "Availability"), "A separate projection with itemId, time windows, prices, stores and subscriptions."]
])}

Keep raw values in JSON. Encode each path segment once. This example takes the first result with a FriendlyId and looks it up again, so the two IDs printed can be compared.

${fence("bash", String.raw`ALIAS=prod
HITS=$(api "/marketplace/search/items/$ALIAS" -H 'Content-Type: application/json' \
  --data-binary '{"search":"dragon","count":20}') &&
  jq '.items[] | {id, friendlyId, title}' <<<"$HITS"

if ROW=$(jq -ec 'first(.items[] | select(.friendlyId | strings | length > 0))' <<<"$HITS"); then
  FRIENDLY=$(jq -r '.friendlyId | @uri' <<<"$ROW")
  ID=$(jq -r '.id' <<<"$ROW")
  api "/marketplace/resolve/friendly/$ALIAS/$FRIENDLY" |
    jq --arg id "$ID" '{Id, sameRecord: (.Id == $id),
         children: [.ResolvedReferences[]? | .Id],
         unresolved: ([.ItemReferences[]? | .Id] - [.ResolvedReferences[]? | .Id])}'
fi`)}

The friendly lookup tries an alternate ID of type ${code("FriendlyId")}. An empty result or HTTP 400 or 404 can trigger a search for the alternate ID. A single-item lookup requires display properties, a neutral title and an image URL. A 404 can therefore reflect incomplete display metadata. Check the alias and compare the ID with a batch result before dropping the record.

## Reconcile a batch

${schema("MarketplaceResolveBatchRequest")} accepts ${code("ids")} or ${code("itemIds")} and typed ${code("alternateIds")}. The service merges and deduplicates the item IDs, retaining up to 50. It then requires 1–50 references including the alternate IDs. Split larger inputs before making requests so a long list cannot lose its tail.

${fence("bash", String.raw`if BODY=$(jq -ec '{ids: [.items[].id | strings | select(length > 0)] | unique}
                 | select(.ids | length > 0)' <<<"$HITS"); then
  api "/marketplace/resolve/batch/$ALIAS" -H 'Content-Type: application/json' \
    --data-binary "$BODY" |
    jq --argjson sent "$BODY" '{
      returned: .meta.count,
      skipped: ($sent.ids - .meta.requestedIds),
      unresolved: (.meta.requestedIds - [.items[].Id])
    }'
fi`)}

The two differences answer separate questions. The first detects IDs omitted from the request sent upstream. The second detects accepted IDs missing from the response. For mixed batches, also compare ${code("meta.requestedAlternateIds")} with the returned alternate IDs. Multiple lookup keys can point to the same item.

${fence("json", `{
  "ids": ["<catalog-item-id>"],
  "alternateIds": [{"type": "FriendlyId", "value": "<friendly-id>"}]
}`)}

## Follow a wrapper

A wrapper item links to other catalog records through ${code("ItemReferences[].Id")}. The lookup above keeps the wrapper's own ID and adds the available children to ${code("ResolvedReferences")}. Match children by ID since a missing child can shift their positions. To investigate a nested wrapper, resolve the child's ID under the same title. Track visited IDs to avoid following a cycle.

## Expand a single item

Use ${code("expand=refs,prices,reviews")} on details or select just the fields needed for the screen. See the ${page("combined request", "Catalog-Recipes", "inspect-one-result")} for a complete example.

${table(["Expansion", "How to read it"], [
    [code("refs"), "Resolve one level of ItemReferences. A record without links can omit ResolvedReferences."],
    [code("prices"), "StorePrices contains storeId, storeTitle and amounts. The lookup checks up to " + code("STORE_MAX_FOR_PRICE_ENRICH") + " stores, default 12, and can include inactive stores."],
    [code("reviews"), "Reviews contains a summary and a sample of up to ten reviews. Use the rating counts for totals."]
])}

An empty expansion can mean it was never requested. If base metadata looks old, try ${code("fresh=true")} on details. That bypasses the base item cache. Expansions can still reuse cached results.

## Decide which price to display

Take the first hit from the initial search. The price list preserves distinct currency and amount pairs. Keep currency identifiers when comparing prices.

${fence("bash", String.raw`if ITEM=$(jq -er '.items[0].id | strings | select(length > 0) | @uri' <<<"$HITS"); then
  api "/marketplace/availability/$ALIAS/$ITEM" |
    jq '{itemId, available, startDate, endDate, isFree, prices,
         activeStores: [.stores[] | select(.active) | {id, prices, endDate}],
         includedIn: [.subscriptions[] | select(.active) | {label, endDate}]}'
fi`)}

1. **Check the item window.** The start uses StartDate with CreationDate as fallback. The end uses EndDate with the display property endDate as fallback. The start is inclusive and the end exclusive. An absent bound leaves that side open.
2. **Check the catalog price.** A valid nonnegative display price takes priority in Minecoins. Otherwise the valid price options must agree on the amount. Missing or conflicting amounts leave the catalog price unknown.
3. **Check active stores.** An available item qualifies as free if its catalog price is zero or an active store has a nonempty list of valid prices for that item and all are zero. A store with amounts 0 and 310 fails that test.
4. **Keep the context.** The public index's free filter considers the catalog price. Availability can identify a temporary free store offer on an otherwise paid item. Store membership and subscription tags alone do not establish player ownership.

For compatibility checks, inspect ${code("clientVersions.variants")} alongside the item-level min and max. The variants describe content versions without exposing binary URLs. The language list combines keys from title, description and keywords. Use a ${page("translation audit", "Search-and-Pagination", "check-a-translation")} to check one field.

## Inspect a sale

${op("GET", "/marketplace/sales/{alias}", "Sales by alias")} groups active stores by ID. ${op("GET", "/marketplace/sales", "Sales without an alias")} uses the configured primary title. An HTTP 404 can mean no sale buckets match. When a result is available, compare the number of store references to the number of distinct IDs, then query one store.

${fence("bash", String.raw`ALIAS=prod
if SALES=$(api "/marketplace/sales/$ALIAS"); then
  jq '{references: .totalItems, unavailableItemIds,
       distinct: ([.sales[].items[].id] | unique | length),
       stores: [.sales[] | {id, endDate, references: (.items | length)}]}' <<<"$SALES"
  if STORE=$(jq -er '.sales | keys[0] | strings' <<<"$SALES"); then
    BODY=$(jq -nc --arg store "$STORE" '{storeId:$store, count:20}')
    api "/marketplace/search/store/$ALIAS" -H 'Content-Type: application/json' \
      --data-binary "$BODY" | jq '{pagination, items: [.items[] | {id, title, price}]}'
  fi
fi`)}

In a ${schema("SalesOverview")}, the same item may contribute to ${code("totalItems")} once per store. The sale row's ${code("availability")} records whether details could be loaded. Inspect ${code("unavailableItemIds")} for unresolved IDs. Use the availability endpoint for the item's own time window. The creator filter resolves a registered name, and date filters apply to the items in each sale.

${op("POST", "/marketplace/search/store/{alias}", "Store search")} also accepts a ${schema("MarketplaceSearchStoreRef")} or a store alternate ID. Use ${code("pagination.continuationToken")} for more results.

## Check subscription membership

${table(["Discovery list", "Tag", "Display property bounds"], [
    [op("GET", "/marketplace/marketplace-pass/{alias}", "Marketplace Pass"), code("csb"), code("csbStartDate") + " and " + code("csbEndDate")],
    [op("GET", "/marketplace/realms-plus/{alias}", "Realms Plus"), code("realms_plus"), code("realmsPlusStartDate") + " and " + code("realmsPlusEndDate")]
])}

The discovery lists use tags. A tagged offer can appear before its membership starts or after it ends. For a current badge, inspect ${code("subscriptions[].active")} in availability. It requires the tag and checks the subscription's own start and end. Check ${code("available")} separately for the item itself.

See the ${source("lookup service", "src/services/marketplaceService.js")}, ${source("price rules", "src/utils/catalogPrices.js")}, ${source("availability projection", "src/services/availabilityService.js")} and ${source("subscription definitions", "src/utils/marketplaceSubscriptions.js")}.`
    };
}

function creatorAnalytics({code, fence, op, page, schema, signIn, source, table}) {
    return {
        id: "Creator-Analytics",
        title: "Creator Analytics",
        summary: "Match creator identities, interpret release and rating statistics and investigate differences between titles.",
        body: `## Start with the right identity

Follow ${signIn}. A creator can have a registry name, a display name and an account ID. Start with ${op("GET", "/creators", "the creator directory")}. Its entries expose ${code("creatorName")}, ${code("displayName")} and a nullable ${code("imageUrl")}. Use the statistics response for the registered ID.

${fence("bash", String.raw`ALIAS=prod
CREATORS=$(api /creators) &&
  jq '.[:10] | map({creatorName, displayName})' <<<"$CREATORS"
NAME=$(jq -er 'first(.[].creatorName | strings | select(length > 0))' <<<"$CREATORS") &&
  CREATOR=$(jq -nr --arg name "$NAME" '$name | @uri') &&
  printf 'Selected %s\n' "$NAME"`)}

This selects the first registry entry with a name. To follow another creator, set ${code("NAME")} to a name from the list and encode ${code("CREATOR")} again. Use the raw name with ${code("--data-urlencode")} and the encoded value in the path.

${table(["Source", "How it matches"], [
    ["Statistics, creator pages and comparison by name", "Registry creatorName or displayName, ignoring case and whitespace. An unknown name can return HTTP 404."],
    [page("Catalog Index", "Catalog-Index"), "The creator filter uses normalized names and registered aliases. The creatorId filter matches the exact stored ID."],
    [page("Advanced search", "Search-and-Pagination", "refine-the-query"), "The creatorName filter compares the displayed name after trimming and ignoring case."],
    ["Development comparison", "The creator filter checks the displayed name on any compared variant. It ignores case and collapses whitespace."]
])}

## Measure a production catalog

${op("GET", "/marketplace/{creatorName}/stats", "Creator statistics")} resolves the name to an account ID, then queries the primary title set by ${code("TITLE_ID")}, falling back to ${code("20CA2")}. It has no alias parameter. Check how that title maps to ${code("prod")} on your deployment before comparing results with browse.

${fence("bash", String.raw`STATS=$(api "/marketplace/$CREATOR/stats" -G \
  --data-urlencode months=6 --data-urlencode latestLimit=3 \
  --data-urlencode topRatedLimit=3) &&
  jq '{creator, totalItems, priceStats, avgRating, votes: .ratingStats.totalCount,
       releases: .cadence.itemsPerMonthWindow,
       recent: [.latestItems[] | {id, title, startDate}],
       byVotes: [.topRatedItems[] | {id, title}]}' <<<"$STATS"`)}

${table(["Field in " + schema("CreatorStats"), "Interpretation"], [
    [code("cadence.itemsPerMonthWindow"), "UTC month and release count, with zeros for quiet months. months selects 1–36 months, default 12. It only changes this series."],
    [code("latestItems") + " / " + code("topRatedItems"), "Summary rows ordered by release date or vote count respectively. Both limits default to 5 and are capped at 50."],
    [code("lastItem") + " / " + code("last10Items"), "Recent item records remain present with includeLists=false, which empties the two summary arrays."],
    [code("totalValue") + " / " + code("priceStats"), "Sum and descriptive statistics of numeric display prices. A missing display price contributes no sample. A zero price contributes one."],
    [code("realMoneyValue"), "Catalog value estimates in USD and EUR. The response has no unit sales or revenue data."],
    [code("avgRating"), "Rounded mean of the valid item averages with positive vote counts. Each item contributes once. Zero means no eligible average."]
])}

The account ID can cover multiple display names. The index first uses the source creator ID, then the registry ID and finally a name-based fallback. To diagnose a discrepancy, compare name and ID on the same snapshot with all current scopes enabled.

${fence("bash", String.raw`if ACCOUNT=$(jq -er '.creator.id | strings | select(length > 0)' <<<"$STATS"); then
  for FILTER in "creator=$NAME" "creatorId=$ACCOUNT"; do
    curl -fsS -G "$BASE/marketplace/browse" --data-urlencode scope=all \
      --data-urlencode limit=10 --data-urlencode "$FILTER" |
      jq --arg filter "$FILTER" '{filter: $filter, snapshot: .coverage.snapshotId,
           total: .meta.total, sample: [.items[] |
             {creatorId, name: .DisplayProperties.creatorName}]}'
  done
fi`)}

Compare the snapshot IDs before interpreting the totals. A name match can cover several source IDs and an account can publish under several names. Check the index age and archive filter as well.

## Read the star counts

${code("ratingStats.totalCount")} adds reported positive vote totals. ${code("ratingsDistribution")} uses all five ${schema("CreatorStarCounts")} bins only for items whose counters are nonnegative integers and add up to the reported total. A missing or inconsistent breakdown can make the distribution sum smaller than the reported total.

${fence("bash", String.raw`jq '.ratingsDistribution as $bins
    | ([$bins[]] | add) as $known
    | {reported: .ratingStats.totalCount, classified: $known,
       unclassified: (.ratingStats.totalCount - $known),
       fiveStarShare: (if $known > 0 then $bins["5"] / $known else null end)}' <<<"$STATS"

jq '.ratingsDistributionPerYearMonthly | to_entries[] | .value | to_entries[]
    | {releaseMonth: .key, classified: ([.value[]] | add), fiveStar: .value["5"]}' \
  <<<"$STATS"`)}

**Worked example** · An item with 23, 4, 7, 8 and 65 votes from one to five stars has 107 classified votes. Exactly eight belong to the four-star bin. If a second item reports ten votes with no breakdown, the reported total becomes 117. The classified total stays at 107. A five-star share computed from the available bins is 65 divided by 107.

Year and month groupings use the item's StartDate, falling back to CreationDate. For example, ${code('ratingsDistributionPerYearMonthly["2025"]["2025-03"]')} includes the current votes of items released in March 2025, even votes cast much later. Items without a usable release date can contribute to the global count while missing from the date groups.

## Inspect creator pages

${op("GET", "/marketplace/creator-pages/{alias}", "Creator pages")} retrieves ${code("CreatorPageManifest_V1.0.0")} records for one title. Use it to inspect the creator's page metadata separately from the items counted in statistics.

${fence("bash", String.raw`api "/marketplace/creator-pages/$ALIAS" -G --data-urlencode "creatorName=$NAME" \
  --data-urlencode page=1 --data-urlencode pageSize=5 |
  jq '{meta, manifests: [.items[] | {Id, Title, ContentType, StartDate}]}'`)}

The service follows upstream tokens, loads each manifest's details and deduplicates IDs before local pagination. A repeated token or a missing detail record can cause HTTP 502. A creator can publish items without a matching page manifest.

## Compare environments

Choose the question first. ${op("GET", "/marketplace/compare/{creatorName}", "Compare by creator")} returns an array for each configured title alias. ${op("GET", "/marketplace/dev-comparison", "Development comparison")} returns findings from the most recent saved scan of production, development and staging.

${fence("bash", String.raw`api "/marketplace/compare/$CREATOR" -G \
  --data-urlencode full=false --data-urlencode refs=false |
  jq 'to_entries | map({alias: .key, items: (.value | length)})'

DISPLAY=$(jq -er '.creator.displayName | strings | select(length > 0)' <<<"$STATS") &&
  api /marketplace/dev-comparison -G --data-urlencode "creator=$DISPLAY" \
    --data-urlencode environment=dev |
    jq '{comparedAt, complete, stale, refreshing, filtered: .total,
         allFindings: .summary, sample: [.items[:10][] |
           {offerId, environment, kind, prodNames, devNames}]}'`)}

For the first request, ${code("full=false")} and ${code("refs=false")} avoid extra detail and reference lookups. The second request checks the saved scan. Its ${code("total")} counts matching findings after filtering. Its ${code("summary")} describes the full comparison, including the other creators and environments.

### Trace one finding

1. **Check freshness.** An initial scan can return HTTP 503. A saved scan can report ${code("complete=true")} while ${code("refreshing=true")}. A missing staging title, a refresh failure or an age over twice the scan interval sets ${code("stale=true")}.
2. **Identify the group.** The scanner skips stores, currencies, shell content and records lacking required metadata. It groups by lowercased offerId, falling back to FriendlyId. The unmatched counters include records lacking a grouping key.
3. **Read the kind.** A group found only on the comparison side yields ${code("dev-only")} or ${code("stage-only")}. Differing sets of normalized titles yield ${code("name-different")}. The comparison checks development and staging independently against production.
4. **Inspect the variants.** Keep both environment and offerId as the finding key. Compare the ${code("prod")}, ${code("dev")} or ${code("stage")} arrays and resolve each variant ID under its own alias with ${page("Item Resolution", "Item-Resolution")}. A price change alone or a group present only in production will not produce a finding.

See ${schema("DevComparisonResponse")}, the ${source("creator registry", "src/utils/creators.js")}, ${source("statistics and title comparison", "src/services/marketplaceService.js")}, ${source("creator page loader", "src/services/creatorPagesService.js")} and ${source("development comparison", "src/services/devComparisonService.js")}.`
    };
}

function catalogPages(ctx, md) {
    const helpers = {...md, schema: name => schemaLink(ctx, name)};
    return [catalogIndex, searchAndPagination, itemResolution, creatorAnalytics].map(build => build(helpers));
}

module.exports = {catalogPages};
