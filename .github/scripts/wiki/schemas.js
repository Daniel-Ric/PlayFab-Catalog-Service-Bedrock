"use strict";

const groups = [
    {
        id: "Schema-Catalog", title: "Catalog and pagination",
        summary: "Look up items, images, title aliases, batch resolution, result counts and errors."
    },
    {
        id: "Schema-Search", title: "Search and suggestions", matches: /^MarketplaceSearch(?!Audit)/,
        summary: "Build a store or item search and read its results, suggestions and continuation token."
    },
    {
        id: "Schema-Search-Tools", title: "Advanced search, languages and audits", matches: /^(AdvancedSearch|MarketplaceLocalizedSearch|MarketplaceSearchAudit)/,
        summary: "Check filter options, sorting, facets, localized results and catalog audit issues."
    },
    {
        id: "Schema-Creators", title: "Creators and catalog comparisons", matches: /^(Creator|DevComparison)/,
        summary: "Read creator profiles, star counts and differences between catalog environments."
    },
    {
        id: "Schema-Featured", title: "Featured servers and persona content", matches: /^Featured/,
        summary: "Explore server listings, experience details, image variants and Dressing Room categories."
    },
    {
        id: "Schema-Sales", title: "Sales and prices", matches: /^(Sale|Price)/,
        summary: "Inspect sale windows, store items, currency amounts and sale changes."
    },
    {
        id: "Schema-Webhooks", title: "Webhooks", matches: /^Webhook/,
        summary: "Check webhook registration fields, saved settings and test results."
    }
];

function groupFor(name) {
    return groups.find(group => group.matches?.test(name)) || groups[0];
}

function schemaLink({md}, name) {
    return md.page(name, groupFor(name).id, md.slug(name));
}

function referenceName(ref) {
    return ref?.match(/^#\/components\/schemas\/([^/]+)$/)?.[1];
}

function indexReferences(ctx) {
    const schemas = ctx.spec.components.schemas;
    const index = new Map(Object.keys(schemas).map(name => [name, {operations: new Set(), schemas: new Set()}]));
    function visit(node, kind, from) {
        if (!node || typeof node !== "object") return;
        const target = index.get(referenceName(node.$ref));
        if (target) target[kind].add(from);
        for (const child of Object.values(node)) visit(child, kind, from);
    }
    for (const op of ctx.ops) visit(op.operation, "operations", op);
    for (const [name, schema] of Object.entries(schemas)) visit(schema, "schemas", name);
    return index;
}

function backlinks(ctx, usage) {
    const {opLink, details} = ctx.md;
    const operations = [...usage.operations].map(op => opLink(op));
    const schemas = [...usage.schemas].sort().map(name => schemaLink(ctx, name));
    const lines = [];
    if (operations.length > 3) {
        lines.push(details(`Used by ${operations.length} operations`, operations.map(link => `- ${link}`).join("\n")));
    } else if (operations.length) {
        lines.push(`**Operations** · ${operations.join(" · ")}`);
    }
    if (schemas.length) lines.push(`**Referenced by** · ${schemas.join(" · ")}`);
    return lines.join("\n\n") || "No other schema or operation references this component directly.";
}

function typeLabel(ctx, schema) {
    const {code} = ctx.md;
    const name = referenceName(schema.$ref);
    const options = schema.oneOf || schema.anyOf || schema.allOf;
    let type;
    if (name) type = schemaLink(ctx, name);
    else if (options) type = options.map(option => {
        const base = referenceName(option.$ref);
        return schema.allOf && base ? schemaLink(ctx, base) : typeLabel(ctx, option);
    }).join(schema.allOf ? " + " : " or ");
    else if (schema.items) type = `array of ${typeLabel(ctx, schema.items)}`;
    else if (typeof schema.additionalProperties === "object") type = `map of ${typeLabel(ctx, schema.additionalProperties)}`;
    else type = code(schema.type || "object");
    if (schema.format) type += ` (${code(schema.format)})`;
    if (schema.nullable || ctx.spec.components.schemas[name]?.nullable) type += ` or ${code("null")}`;
    return type;
}

function fieldRules({md}, schema) {
    const {code, text} = md;
    const rules = [];
    if (schema.additionalProperties === false) rules.push("Listed fields only");
    if (schema.additionalProperties === true) rules.push("Extra fields allowed");
    if (schema.items?.additionalProperties === false) rules.push("Listed item fields only");
    if (schema.minimum != null && schema.maximum != null) rules.push(`${schema.minimum}–${schema.maximum}`);
    else if (schema.minimum != null) rules.push(`At least ${schema.minimum}`);
    else if (schema.maximum != null) rules.push(`At most ${schema.maximum}`);
    if (schema.maxLength != null) rules.push(`Up to ${schema.maxLength} characters`);
    if (schema.maxItems != null) rules.push(`Up to ${schema.maxItems} items`);
    if (schema.default !== undefined) rules.push(`Default ${code(schema.default)}`);
    if (schema.enum) rules.push(schema.enum.map(value => code(value)).join(", "));
    for (const option of schema.oneOf || [schema]) {
        if (option.items?.enum) rules.push(`Array values must be one of ${option.items.enum.map(value => code(value)).join(", ")}`);
    }
    if (schema.description) rules.push(text(schema.description.replace(/;\s+(\w)/g, (_, letter) => ". " + letter.toUpperCase())));
    if (schema.example !== undefined) rules.push(`Example ${code(typeof schema.example === "string" ? schema.example : JSON.stringify(schema.example))}`);
    return rules.join(" · ");
}

function fields(ctx, schema) {
    const {code, table, details} = ctx.md;
    const top = [];
    const nested = [];
    function collect(node, path) {
        for (const [name, field] of Object.entries(node.properties || {})) {
            const fieldPath = path ? `${path}.${name}` : name;
            const presence = node.required?.includes(name) ? "**Required**" : "Optional";
            const rules = [presence, fieldRules(ctx, field)].filter(Boolean).join(" · ");
            (path ? nested : top).push([code(fieldPath), typeLabel(ctx, field), rules]);
            collect(field, fieldPath);
        }
        if (node.items) collect(node.items, path + "[]");
        if (typeof node.additionalProperties === "object") collect(node.additionalProperties, path + ".*");
        for (const branch of node.allOf || node.oneOf || node.anyOf || []) collect(branch, path);
    }
    collect(schema, "");
    const primary = top.length ? table(["Field", "Type", "Rules"], top) : "";
    if (!nested.length) return primary;
    const secondary = table(["Nested field", "Type", "Rules"], nested);
    return [primary, nested.length > 6 ? details(`Nested fields (${nested.length})`, secondary) : secondary].join("\n\n");
}

function schemaSection(ctx, name, usage) {
    const schema = ctx.spec.components.schemas[name];
    return [
        `## ${name}`,
        [typeLabel(ctx, schema), fieldRules(ctx, schema)].filter(Boolean).join(" · "),
        fields(ctx, schema),
        backlinks(ctx, usage)
    ].filter(Boolean).join("\n\n");
}

function schemaPages(ctx) {
    const {page, code} = ctx.md;
    const usage = indexReferences(ctx);
    const names = [...usage.keys()].sort();
    const pages = [];
    const index = [];
    for (const group of groups) {
        const members = names.filter(name => groupFor(name) === group);
        if (!members.length) continue;
        const links = members.map(name => schemaLink(ctx, name)).join(" · ");
        index.push(`**${page(group.title, group.id)}**\n\n${links}`);
        const sections = members.map(name => schemaSection(ctx, name, usage.get(name)));
        const body = [page("All schemas", "Schemas"), links, ...sections].join("\n\n");
        pages.push({id: group.id, title: group.title, summary: group.summary, body});
    }
    const guide = `Required fields must be present in their parent object. A value may be ${code("null")} where indicated. Nested paths use ${code("[]")} for array entries and ${code("*")} for map keys. A plus sign combines schemas.`;
    return [{
        id: "Schemas", title: "Schemas",
        summary: `Find the fields, types and direct references for ${names.length} OpenAPI schemas.`,
        body: [guide, ...index].join("\n\n")
    }, ...pages];
}

module.exports = {schemaPages, schemaLink};
