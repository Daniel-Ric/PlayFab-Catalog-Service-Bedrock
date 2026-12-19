"use strict";

const collection = require("../../../PlayFab Service - VMC.postman_collection.json");

function collectionGuide(ctx) {
    const {source, code, page, table, opLink, details} = ctx.md;
    const folders = new Map();
    const covered = new Set();
    function visit(items, folder) {
        for (const item of items) {
            if (item.item) {
                visit(item.item, [...folder, item.name]);
                continue;
            }
            const {method, url} = item.request;
            const parts = url.path;
            const match = ctx.ops.find(op => {
                if (op.method !== method) return false;
                const segments = op.route.slice(1).split("/");
                return segments.length === parts.length && segments.every((part, i) =>
                    part === parts[i] || (part.startsWith("{") && parts[i].startsWith("{{")));
            });
            if (match) covered.add(match);
            const key = folder.join(" / ");
            if (!folders.has(key)) folders.set(key, []);
            folders.get(key).push([code(item.name), match ? opLink(match, "Reference") : "Service route"]);
        }
    }
    visit(collection.item, []);
    const count = [...folders.values()].reduce((total, items) => total + items.length, 0);
    const missing = ctx.ops.filter(op => !covered.has(op));
    const directory = [...folders.entries()].map(([folder, rows]) =>
        details(`${folder} (${rows.length})`, table(["Saved request", "API"], rows)));
    return {
        id: "Postman", title: "Postman",
        summary: `The collection contains ${count} requests covering ${covered.size} of ${ctx.ops.length} OpenAPI operations. Some requests demonstrate different filters on the same path.`,
        body: [
            "## Set up a private copy",
            `1. Import the ${source("collection JSON", "PlayFab Service - VMC.postman_collection.json")} into a private workspace. Set ${code("baseUrl")} to your service, for example ${code("http://localhost:3000")}.
2. Open **Marketplace / Public Catalog Index** and send ${code("GET /marketplace/browse")}. Check ${code("coverage.status")} and ${code("items")}. This request needs no credentials.
3. For protected routes, set local values for ${code("adminUser")} and ${code("adminPass")}. Send ${code("POST /login")} under **Auth**. Its script saves ${code("token")} and the expiration time in ${code("token_exp")}.
4. Send ${code("GET /titles")} and check that ${code("alias_prod")} points to the intended alias. For a different deployment, clear the token, cursor and saved IDs before switching hosts.`,
            "> **Run individual requests.** The collection includes title creation and deletion, webhook changes and real test deliveries. Keep credentials and saved tokens out of shared exports.",
            "## Follow a result",
            table(["First request", "Next step"], [
                ["Browse", `Enable the disabled ${code("cursor")} parameter to send ${code("nextBrowseCursor")} with the original query. Disable it when changing filters or after HTTP 409.`],
                ["Search items", `Run the continuation request only when ${code("nextSearchContinuationToken")} is populated. Keep the same keyword, count and title.`],
                ["Item details", `Copy a catalog ${code("Id")} or search ${code("id")} into ${code("itemId")}. Compare the price with the availability request under **Items**.`],
                ["Featured servers", `Check ${code("featuredServerExperienceId")} before loading one experience. Its ID can differ from the catalog item ID.`],
                ["Conditional request", `Check ${code("lastEtag")} against the same URL. Other requests can overwrite it. See ${page("response revalidation", "Runtime-Data-Flow", "revalidate-a-response")}.`]
            ]),
            "## Request directory",
            missing.length ? "No saved request for " + missing.map(op => opLink(op)).join(", ") : "Every documented operation has a saved request. Service routes include the root and documentation resources.",
            ...directory
        ].join("\n\n")
    };
}

function javascriptGuide({md}) {
    const {code, fence, page} = md;
    return {
        id: "JavaScript-Client", title: "JavaScript client",
        summary: "Read a bounded list of public catalog cards from Node.js and handle a snapshot change between pages.",
        body: [
            "## Read the first three pages",
            `Save this as ${code("worlds.mjs")} and run ${code("node worlds.mjs")} while the ${page("local service", "Getting-Started")} is running. It needs Node.js 22 or 24 and no additional packages.`,
            fence("js", `async function worlds(base) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const cards = [];
    const url = new URL("/marketplace/browse", base);
    url.search = new URLSearchParams({ category: "worldtemplate", limit: "12" });

    for (let page = 1; page <= 3; page++) {
      const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (response.status === 409 && attempt === 0) break;
      if (!response.ok) throw new Error("Catalog HTTP " + response.status);

      const { items, pagination, coverage } = await response.json();
      if (coverage.status === "partial") throw new Error("Initial import pending");
      cards.push(...items);
      if (!pagination.nextCursor || page === 3) {
        return { cards, status: coverage.status };
      }
      url.searchParams.set("cursor", pagination.nextCursor);
    }
  }
}

const { cards, status } = await worlds("http://localhost:3000");
console.log(status, cards.length);
console.table(cards.map(({ Id, Title }) => ({
  id: Id,
  title: Title["en-US"] ?? Title.NEUTRAL ?? Object.values(Title)[0] ?? Id
})));`),
            "## Interpret the result",
            `The limit of 12 applies to each page. The function returns up to 36 cards, even when the catalog contains more. Keep the status visible alongside the results. A stale snapshot can be useful while a replacement is being built.`,
            `The first HTTP 409 discards the in-memory list and restarts the same query. A second conflict raises an error. This prevents a mixed list when items have changed order. If you persist pages, stage them under a snapshot ID and switch readers only after the final page.`,
            "## Adapt the client",
            `- To filter by creator, set ${code('url.searchParams.set("creator", name)')} before the inner loop. A new search starts without a cursor.
- To fetch an item, use its ${code("Id")} with ${page("item lookup", "API-Items")}. Keep protected requests on a trusted server.
- For native search, use the continuation token returned by that endpoint. See ${page("search and pagination", "Search-and-Pagination")} before reusing a paging loop.`
        ].join("\n\n")
    };
}

module.exports = {collectionGuide, javascriptGuide};
