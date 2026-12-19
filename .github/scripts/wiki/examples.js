"use strict";

const queries = {
    "/marketplace/browse": "category=worldtemplate&limit=6",
    "/marketplace/details/{alias}/{itemId}": "expand=prices,refs",
    "/marketplace/search/{alias}": "keyword=skyblock&page=1&pageSize=12",
    "/marketplace/search/suggest/{alias}": "q=sky&count=5",
    "/marketplace/latest/{alias}": "count=6"
};

const bodies = {
    "/marketplace/resolve/batch/{alias}": {ids: ["YOUR_ITEM_ID"]},
    "/marketplace/search/advanced/{alias}": {mode: "cursor", count: 12, query: {text: "skyblock"}},
    "/marketplace/search/items/{alias}": {search: "skyblock", count: 12},
    "/marketplace/search/store/{alias}": {storeId: "YOUR_STORE_ID", count: 12},
    "/marketplace/search/localized/{alias}": {search: "skyblock", languages: ["en-US", "de-DE"]},
    "/marketplace/search/audit/{alias}": {search: "skyblock", maxPages: 1},
    "/titles": {alias: "sandbox", id: "YOUR_TITLE_ID"},
    "/webhooks": {url: "https://example.org/catalog", active: false},
    "/webhooks/{id}": {active: false}
};

function requestExample(ctx, op) {
    const {code, fence, page} = ctx.md;
    const {route, method, operation, access} = op;
    if (route === "/login") {
        return `Send ${code("username")} and ${code("password")} in JSON. ${page("Sign in from Bash", "Getting-Started", "sign-in-from-bash")} shows how to keep the password off the command line.`;
    }

    const body = operation.requestBody && bodies[route];
    if (method !== "GET" && !route.startsWith("/marketplace/")) {
        const warning = route.endsWith("/test") ? "This sends a test delivery to the registered URL."
            : method === "DELETE" ? "This removes the selected record. Verify its identifier before sending the request."
                : "This changes saved settings. Use a test instance and replace the example values.";
        return [`> **Write operation** · ${warning}`, body && fence("json", JSON.stringify(body, null, 2))].filter(Boolean).join("\n\n");
    }

    const params = operation.parameters || [];
    const query = new URLSearchParams(queries[route]);
    if (method === "GET" && !query.size && params.some(param => param.name === "pageSize")) {
        query.set("page", "1");
        query.set("pageSize", "12");
    }
    for (const param of params) {
        if (param.in === "query" && param.required && !query.has(param.name)) query.set(param.name, "YOUR_" + param.name.toUpperCase());
    }
    const url = route.replace(/\{(\w+)\}/g, (_, key) => {
        if (key === "alias") return "prod";
        if (key === "tag") return "Adventure";
        return "YOUR_" + key.replace(/([a-z])([A-Z])/g, "$1_$2").toUpperCase();
    }) + (query.size ? "?" + query : "");

    let command = access === "Public" ? `curl -fsS "http://localhost:3000${url}"` : `api '${url}'`;
    if (route === "/events/stream") command += " -N";
    if (route === "/webhooks") command += " | jq 'map({id, active, events})'";
    if (route === "/webhooks/{id}") command += " | jq '{id, active, events}'";
    if (route === "/marketplace/mc-token") command += " -o /dev/null -w 'HTTP %{http_code}\\n'";
    if (body) command += ` \\\n  -H 'Content-Type: application/json' \\\n  --data '${JSON.stringify(body)}'`;
    else if (method !== "GET") command += ` -X ${method}`;
    return fence("bash", command);
}

module.exports = {requestExample};
