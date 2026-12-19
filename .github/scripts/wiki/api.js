"use strict";

const fs = require("node:fs");
const path = require("node:path");
const YAML = require("js-yaml");
const {schemaLink} = require("./schemas");
const {requestExample} = require("./examples");

const topics = [
    ["Index", "Public catalog", /^\/marketplace\/(browse|home|coverage|index-stats)$/, "Browse local cards, populate a home screen and check snapshot freshness.", "Catalog-Index"],
    ["Discovery", "Discovery", /^\/marketplace\/(all|latest|free|popular|tag|summary|recommendations)\//, "List items by title, tag or popularity and find recommendations.", "Catalog-Recipes"],
    ["Search", "Search", /^\/marketplace\/search\//, "Search by keyword, apply filters, get suggestions and audit translations.", "Search-and-Pagination"],
    ["Items", "Item lookup", /^\/marketplace\/(details|friendly|resolve)\//, "Look up a single item, follow a wrapper or resolve a batch of IDs.", "Item-Resolution"],
    ["Offers", "Prices and subscriptions", /^\/marketplace\/(availability|sales|marketplace-pass|realms-plus)\b/, "Check stores, sales, Marketplace Pass and Realms Plus.", "Item-Resolution"],
    ["Creators", "Creators and comparisons", /^\/(creators|marketplace\/(creator-pages|compare|dev-comparison|\{creatorName\}\/stats))\b/, "Find creator profiles, statistics and changes across environments.", "Creator-Analytics"],
    ["Featured", "Featured content", /^\/marketplace\/featured-/, "Read featured server listings, experience details and persona content.", "Catalog-Recipes"],
    ["Events", "Events and webhooks", /^\/(events|webhooks)\b/, "Stream changes or register a webhook receiver.", "Events-and-Webhooks"],
    ["Access", "Access and titles", /^\/(login|session|titles|marketplace\/mc-token)\b/, "Sign in, inspect a session and manage title aliases.", "Security-and-Authentication"],
    ["Status", "Service status", /^\/(health|version)$/, "Inspect service health, build information and update status.", "Operations"],
    ["Other", "Other operations", /.*/, "Explore additional operations in the current OpenAPI contract.", "Development"]
];

function operations(ctx) {
    const {spec, files, md, root} = ctx;
    const sources = new Map();
    for (const file of files.filter(file => file.startsWith("src/docs/paths/") && /\.ya?ml$/.test(file))) {
        const paths = YAML.load(fs.readFileSync(path.join(root, file), "utf8"), {schema: YAML.JSON_SCHEMA});
        for (const route of Object.keys(paths)) sources.set(route, file);
    }
    const result = [];
    for (const [route, item] of Object.entries(spec.paths)) {
        const [topic] = topics.find(([, , pattern]) => pattern.test(route));
        for (const [verb, operation] of Object.entries(item)) {
            if (!/^(get|post|put|patch|delete|options|head|trace)$/.test(verb)) continue;
            const security = operation.security ?? spec.security ?? [];
            const isPublic = !security.length || security.some(entry => !Object.keys(entry).length);
            const admin = /^\/(session|webhooks)\b/.test(route);
            const method = verb.toUpperCase();
            result.push({
                method, route, operation, group: "API-" + topic,
                anchor: md.slug(method + " " + route),
                access: isPublic ? "Public" : admin ? "Admin" : "Bearer",
                file: sources.get(route) || "src/docs/openapi-base.yaml"
            });
        }
    }
    return result;
}

function shape(ctx, schema) {
    const {code} = ctx.md;
    if (schema.$ref) return schemaLink(ctx, schema.$ref.split("/").pop());
    if (schema.items) return "array of " + shape(ctx, schema.items);
    const variants = schema.oneOf || schema.anyOf || schema.allOf;
    if (variants) return variants.map(part => shape(ctx, part)).join(schema.allOf ? " + " : " or ");
    const keys = Object.keys(schema.properties || {});
    return keys.length ? keys.map(code).join(", ") : code(schema.type || "object");
}

function parameters(ctx, op) {
    const {table, code, text, details} = ctx.md;
    const params = op.operation.parameters || [];
    if (!params.length) return "";
    const rows = params.map(param => {
        const s = param.schema || {};
        const rules = [];
        if (param.required) rules.push("**Required**");
        if (s.format) rules.push(code(s.format));
        if (s.default !== undefined) rules.push("Default " + code(s.default));
        if (s.minimum != null) rules.push("Min " + s.minimum);
        if (s.maximum != null) rules.push("Max " + s.maximum);
        if (s.maxLength != null) rules.push("Up to " + s.maxLength + " characters");
        if (s.enum) rules.push(s.enum.map(code).join(", "));
        if (param.description) rules.push(text(param.description));
        const example = param.example ?? s.example;
        if (example != null) rules.push("Example " + code(example));
        return [code(param.name), param.in + " · " + shape(ctx, s), rules.join(" · ") || "Optional"];
    });
    const output = table(["Parameter", "Location and type", "Usage"], rows);
    return rows.length > 4 ? details(`Parameters (${rows.length}) · ${params.filter(p => p.required).length} required`, output) : output;
}

function responses(ctx, operation) {
    const {table, code, text, details} = ctx.md;
    const rows = Object.entries(operation.responses).map(([status, response]) => {
        const formats = Object.entries(response.content || {}).map(([type, media]) =>
            media.schema ? shape(ctx, media.schema) : code(type));
        const headers = Object.keys(response.headers || {});
        if (headers.length) formats.push("Headers " + headers.map(code).join(", "));
        return [code(status), text(response.description || ""), formats.join(" · ") || "—"];
    });
    return details("Responses · " + Object.keys(operation.responses).join(", "), table(["HTTP", "Meaning", "Body and headers"], rows));
}

function operationSection(ctx, op) {
    const {code, text, source, details} = ctx.md;
    const {route, method, operation} = op;
    const request = operation.requestBody;
    const schema = request?.content?.["application/json"]?.schema;
    const description = text(operation.description || "");
    return [
        `## ${method} ${code(route)}`,
        `**${op.access}** · ${text(operation.summary || route)} · ${source("OpenAPI", op.file)}`,
        description.length > 450 ? details("Behavior and limitations", description) : description,
        request && `**JSON body** · ${request.required ? "Required" : "Optional"}${schema ? " · " + shape(ctx, schema) : ""}`,
        requestExample(ctx, op),
        parameters(ctx, op),
        responses(ctx, operation)
    ].filter(Boolean).join("\n\n");
}

function apiPages(ctx) {
    const {ops, md} = ctx;
    const {page, code, table, opLink, text, details} = md;
    const pages = [];
    const index = [];
    for (const [topic, title, , summary, guide] of topics) {
        const id = "API-" + topic;
        const members = ops.filter(op => op.group === id);
        if (!members.length) continue;
        index.push([page(title, id), members.length, summary]);
        const links = members.map(op => [opLink(op), text(op.operation.summary || op.route)]);
        const setup = members.some(op => op.access !== "Public")
            ? `Use the ${page("Bash helper", "Getting-Started", "sign-in-from-bash")} for ${code("api")} requests. Replace ${code("prod")} with a configured alias and ${code("YOUR_…")} with URL-encoded path values or plain JSON values.` : "";
        const body = [
            `${page("Practical guide", guide)} · ${page("Access rules", "Security-and-Authentication")} · ${page("Schemas", "Schemas")}`,
            table(["Jump to an operation", "Purpose"], links), setup,
            ...members.map(op => operationSection(ctx, op))
        ].filter(Boolean).join("\n\n");
        pages.push({id, title, summary, body});
    }
    const access = ["Public", "Bearer", "Admin"].map(kind => `**${ops.filter(op => op.access === kind).length}** ${kind.toLowerCase()}`);
    const body = [
        table(["Topic", "Calls", "When to use it"], index),
        "## Access and examples",
        `${access.join(" · ")}. Public calls need no token. Bearer calls require a JWT. Admin calls also require the admin role. See ${page("access rules", "Security-and-Authentication")} for sensitive fields.`,
        `Run ${page("the sign-in example", "Getting-Started", "sign-in-from-bash")} once to define the ${code("api")} helper. Download ${code("/openapi.json")} from your instance for its exact contract or import the ${md.source("Postman collection", "PlayFab Service - VMC.postman_collection.json")}.`,
        details("Find an operation by path", table(["Method and route", "Purpose"], ops.map(op => [opLink(op), text(op.operation.summary || "")])))
    ].join("\n\n");
    return [{
        id: "API-Reference", title: "API reference",
        summary: `Explore ${ops.length} operations on ${Object.keys(ctx.spec.paths).length} paths. Each topic includes requests, parameter rules, responses and links to the OpenAPI source.`, body
    }, ...pages];
}

module.exports = {operations, apiPages};
