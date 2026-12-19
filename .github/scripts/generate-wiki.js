"use strict";

const fs = require("node:fs");
const path = require("node:path");
const pkg = require("../../package.json");
const {getOpenApiSpec} = require("../../src/config/swagger");
const {markdown, guideHelpers} = require("./wiki/markdown");
const {operations, apiPages} = require("./wiki/api");
const {schemaPages} = require("./wiki/schemas");
const {guidePages} = require("./wiki/guides");
const {catalogPages} = require("./wiki/catalog");
const {collectionGuide, javascriptGuide} = require("./wiki/clients");
const {integrationPages} = require("./wiki/integrations");
const {operationsPages} = require("./wiki/operations");
const {runbookPages} = require("./wiki/runbooks");
const {layout} = require("./wiki/layout");
const {validate, writeWiki} = require("./wiki/output");

const root = path.resolve(__dirname, "../..");

function sourceFiles(dir) {
    return fs.readdirSync(path.join(root, dir), {withFileTypes: true}).flatMap(entry => {
        const name = dir + "/" + entry.name;
        if (entry.isDirectory()) return sourceFiles(name);
        return entry.isFile() && /\.(js|ya?ml)$/.test(name) ? [name] : [];
    });
}

function generate() {
    const repository = process.env.GITHUB_REPOSITORY || new URL(pkg.repository.url).pathname.slice(1).replace(/\.git$/, "");
    if (!/^[\w.-]+\/[\w.-]+$/.test(repository)) throw new Error("Invalid GitHub repository name");
    const files = [...sourceFiles("src"), ...sourceFiles("test")].sort();
    const ctx = {root, pkg, repository, files, md: markdown(repository), spec: getOpenApiSpec()};
    ctx.ops = operations(ctx);
    const helpers = guideHelpers(ctx);
    const [start, recipes, security, architecture, runtime, events] = guidePages(helpers);
    const [configuration, health, development, inventory] = operationsPages(ctx);
    const [deployment, storage, troubleshooting, releases] = runbookPages(helpers);
    const pages = layout(ctx, [
        {label: "Start here", pages: [start, recipes, security, collectionGuide(ctx), javascriptGuide(ctx)]},
        {label: "Catalog guides", pages: catalogPages(ctx, helpers)},
        {label: "API reference", expandable: true, pages: apiPages(ctx)},
        {label: "Schemas", expandable: true, pages: schemaPages(ctx)},
        {label: "Event integrations", pages: [events, ...integrationPages(helpers)]},
        {label: "Run the service", pages: [configuration, deployment, health, storage, troubleshooting]},
        {label: "Contribute", pages: [architecture, runtime, development, inventory, releases]}
    ]);
    console.log("Validated " + validate(ctx, pages));
    return pages;
}

if (require.main === module) {
    const args = process.argv.slice(2);
    if (args.length > 1 || (args.length && !["--check", "--sync"].includes(args[0]))) {
        throw new Error("Usage: node .github/scripts/generate-wiki.js [--check | --sync]");
    }
    const pages = generate();
    if (args[0] !== "--check") {
        const sync = args[0] === "--sync";
        const dir = path.join(root, sync ? "wiki-repo" : "build/wiki");
        if (sync && !fs.existsSync(path.join(dir, ".git"))) throw new Error("Missing Git checkout in wiki-repo");
        writeWiki(dir, pages);
        console.log("Wiki output in " + path.relative(root, dir));
    }
}

module.exports = {generate};
