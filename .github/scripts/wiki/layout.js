"use strict";

function home(ctx) {
    const {page, table, fence, code, opLink, repo} = ctx.md;
    const browse = ctx.ops.find(op => op.route === "/marketplace/browse" && op.method === "GET");
    const quickLinks = [
        page("Getting started", "Getting-Started"), page("API reference", "API-Reference"),
        page("Schemas", "Schemas"), page("Postman", "Postman"), `[Latest release](${repo}/releases/latest)`
    ];
    const paths = [
        ["Explore the catalog", [["Browse and filter", "Catalog-Index"], ["Search and paginate", "Search-and-Pagination"], ["Compare creators", "Creator-Analytics"]]],
        ["Build an item page", [["Resolve IDs and prices", "Item-Resolution"], ["Store availability", "API-Offers"], ["Featured servers", "API-Featured"]]],
        ["React to changes", [["Stream events", "Events-and-Webhooks"], ["Choose event types", "Event-Reference"], ["Receive webhooks", "Webhook-Delivery"]]],
        ["Run the service", [["Deploy", "Deployment"], ["Configure", "Configuration"], ["Check health", "Operations"], ["Troubleshoot", "Troubleshooting"]]],
        ["Work on the code", [["Architecture", "Architecture"], ["Development", "Development"], ["Releases", "Releases"]]]
    ];
    return [
        "# PlayFab Catalog for Bedrock",
        "Browse the Minecraft Marketplace, compare offers across titles and follow catalog changes from your own service.",
        quickLinks.join(" · "),
        "## First request",
        `With the ${page("local service running", "Getting-Started")}, list up to six worlds from the public index. No token is required.`,
        fence("bash", `BASE=http://localhost:3000
curl -fsS -G "$BASE/marketplace/browse" \\
  -d category=worldtemplate -d limit=6`),
        `The response contains the cards in ${code("items")}. Use ${code("pagination.nextCursor")} to ${page("load the next page", "Catalog-Recipes", "get-the-next-page")}. If the first import is still pending, ${code("coverage.status")} reads ${code("partial")}.`,
        [opLink(browse, "All filters and sort options"), page("JavaScript example", "JavaScript-Client")].join(" · "),
        "## Guides",
        table(["Task", "Documentation"], paths.map(([task, links]) => [`**${task}**`, links.map(([label, id]) => page(label, id)).join(" · ")])),
        `Browse the ${page("full index", "Contents")} or look up one of ${page(ctx.ops.length + " operations", "API-Reference")} and ${page(Object.keys(ctx.spec.components.schemas).length + " schemas", "Schemas")}.`
    ].join("\n\n");
}

function sidebar(ctx, sections) {
    const {page, details} = ctx.md;
    const links = pages => pages.map(p => "- " + page(p.title, p.id)).join("\n");
    return [
        `**${page("Home", "Home")} · ${page("All guides", "Contents")}**`,
        ...sections.map(({label, pages, expandable}) => {
            if (expandable) {
                const [index, ...topics] = pages;
                return `**${page(index.title, index.id)}**\n\n${details(`Browse ${topics.length} topics`, links(topics))}`;
            }
            return `**${label}**\n\n${links(pages)}`;
        })
    ].join("\n\n");
}

function contents(ctx, sections) {
    const {page, table} = ctx.md;
    return [
        "# Guide index",
        sections.map(section => page(section.label, "Contents", ctx.md.slug(section.label))).join(" · "),
        ...sections.flatMap(({label, pages}) => [
            "## " + label,
            table(["Page", "What you will find"], pages.map(p => [page(p.title, p.id), p.summary]))
        ])
    ].join("\n\n");
}

function article(ctx, section, index) {
    const {page, slug} = ctx.md;
    const {pages, label, expandable} = section;
    const {id, title, summary, body} = pages[index];
    const parent = expandable && index > 0 ? page(label, pages[0].id) : page(label, "Contents", slug(label));
    const jump = [...body.matchAll(/^## (.+)$/gm)].map(match => match[1]);
    const links = !expandable && jump.length >= 4 ? jump.map(h => page(h, id, slug(h))).join(" · ") : "";
    const prev = pages[index - 1];
    const next = pages[index + 1];
    const navigation = [
        prev && page("← " + prev.title, prev.id),
        page("Back to top ↑", id, slug(title)),
        next && page(next.title + " →", next.id)
    ].filter(Boolean);
    return [
        `${page("Home", "Home")} / ${parent}`, "# " + title, summary, links,
        body, "---", navigation.join(" · ")
    ].filter(Boolean).join("\n\n");
}

function layout(ctx, sections) {
    const {source, repo, page} = ctx.md;
    const pages = new Map([
        ["Home", home(ctx)],
        ["Contents", contents(ctx, sections)],
        ["_Sidebar", sidebar(ctx, sections)],
        ["_Footer", [
            `${page("Guide index", "Contents")} · ${source("Source", "readme.md")} · [Releases](${repo}/releases) · ${source("Support", "SUPPORT.md")}`,
            `Generated from the ${source("OpenAPI contract", "src/docs/")}, source code and ${source("wiki modules", ".github/scripts/wiki/")}. Edit those files to keep changes across syncs.`
        ].join("\n\n")]
    ]);
    for (const section of sections) {
        section.pages.forEach(({id}, index) => {
            if (pages.has(id)) throw new Error(`Duplicate wiki page ${id}`);
            pages.set(id, article(ctx, section, index));
        });
    }
    return pages;
}

module.exports = {layout};
