const types = {
    feat: "New features", fix: "Fixes", perf: "Performance", refactor: "Improvements",
    style: "Improvements", docs: "Documentation", security: "Security", test: "Build and maintenance",
    ci: "Build and maintenance", chore: "Build and maintenance", build: "Build and maintenance"
};

const headings = ["Breaking changes", "New features", "Fixes", "Security", "Performance", "Improvements",
    "Removed and deprecated", "Documentation", "Build and maintenance", "Other changes"];

function category(text) {
    if (/^(harden|secure|protect|patch vulnerability)\b/i.test(text)) return "Security";
    if (/^(remove|deprecate|drop)\b/i.test(text)) return "Removed and deprecated";
    if (/^(document|update (?:.* )?(?:docs|documentation|readme))\b/i.test(text)) return "Documentation";
    if (/^(add|implement|introduce|support|enable)\b/i.test(text)) return "New features";
    if (/^(fix|resolve|correct|prevent|repair|restore)\b/i.test(text)) return "Fixes";
    if (/^(optimize|accelerate|speed up|reduce latency)\b/i.test(text)) return "Performance";
    if (/^(improve|extend|enhance|refactor|simplify|migrate|update)\b/i.test(text)) return "Improvements";
    if (/^(bump|upgrade|build|test|ci)\b/i.test(text)) return "Build and maintenance";
    return "Other changes";
}

function clean(value) {
    return value.replace(/\s+/g, " ").trim().replace(/([\\`<>\[\]|])/g, "\\$1").replaceAll("@", "@\u200b");
}

export function classify({subject, body, files}, prefix) {
    if (/\[skip release\]|^chore\(release\): update changelog/i.test(subject)) return null;
    const separator = `${prefix} - `;
    const line = subject.startsWith(separator) ? subject.slice(separator.length) : subject;
    const match = /^([a-z]+)(?:\(([^)]+)\))?(!)?:\s*(.+)$/i.exec(line);
    const [, type, scope, bang, title = line] = match || [];
    const footer = body?.match(/^BREAKING[ -]CHANGE:\s*(.+)$/m);
    const breaking = Boolean(footer || bang || /^BREAKING[ -]CHANGE:/i.test(line));
    const internal = files.length > 0 && files.every(file =>
        /^(?:\.github\/|tests?\/|docs\/)|\.(?:md|test\.[cm]?[jt]s|postman_collection\.json)$/i.test(file));
    const documentation = internal && files.every(file => /^(docs\/)|\.(md|postman_collection\.json)$/i.test(file));
    let group = types[type?.toLowerCase()] || category(title);
    if (internal) group = documentation ? "Documentation" : "Build and maintenance";
    if (breaking) group = "Breaking changes";
    if (!breaking && scope === "deps" && /^bump /i.test(title)) return {group, text: "Update production dependencies", bump: "patch", dependency: true};
    let text = title.charAt(0).toUpperCase() + title.slice(1);
    if (scope) text += ` (${scope})`;
    if (footer) text += ` — ${footer[1]}`;
    const deferred = internal || ["docs", "test", "ci"].includes(type);
    const bump = breaking ? "major" : deferred ? null : group === "New features" ? "minor" : "patch";
    return {text: clean(text), group, bump};
}

export function dependencyChanges(before, after) {
    const versions = lock => Object.fromEntries(Object.keys(lock.packages[""].dependencies || {}).map(name =>
        [name, lock.packages[`node_modules/${name}`]?.version ?? lock.packages[""].dependencies[name]]));
    const prev = versions(before);
    const next = versions(after);
    return [...new Set([...Object.keys(prev), ...Object.keys(next)])].sort()
        .filter(name => prev[name] !== next[name])
        .map(name => [name, prev[name] || "—", next[name] || "—"]);
}

export function buildNotes({commits, operations, dependencies, config, repo, base, tag}) {
    const lines = ["## What's new"];
    const seen = new Set();
    for (const heading of headings) {
        const items = [];
        for (const item of commits) {
            const key = item.text.toLowerCase();
            if ((item.dependency && dependencies.length) || item.group !== heading || seen.has(key)) continue;
            items.push(`- ${item.text}`);
            seen.add(key);
        }
        if (items.length) lines.push("", `### ${heading}`, "", ...items);
    }
    if (operations.length) {
        lines.push("", "### API changes", "", "| Method | Endpoint | Change |", "| --- | --- | --- |");
        for (const {key, description, bump} of operations) {
            const [method, path] = key.split(" ");
            const warning = bump === "major" ? "**Breaking** · " : "";
            lines.push(`| \`${method}\` | \`${clean(path)}\` | ${warning}${clean(description)} |`);
        }
    }
    if (dependencies.length) {
        lines.push("", "### Dependencies", "", "| Package | Previous | Updated |", "| --- | --- | --- |");
        for (const row of dependencies) lines.push(`| ${row.map(value => "\`" + clean(value) + "\`").join(" | ")} |`);
    }
    if (lines.length === 1) lines.push("", "Maintenance update.");
    const url = `https://github.com/${repo}`;
    const links = [`[Full changelog](${url}/compare/${base}...${tag})`, `[API documentation](${url}/blob/${tag}/${config.docs})`];
    if (config.postman) links.push(`[Postman collection](${url}/blob/${tag}/${encodeURIComponent(config.postman)})`);
    lines.push("", links.join(" · "));
    return lines.join("\n");
}
