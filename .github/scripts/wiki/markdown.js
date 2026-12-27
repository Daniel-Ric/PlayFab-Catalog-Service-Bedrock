"use strict";

function code(value) {
    const content = String(value).replace(/\r?\n/g, " ");
    const ticks = "`".repeat(Math.max(0, ...Array.from(content.matchAll(/`+/g), m => m[0].length)) + 1);
    const padding = /^`|`$/.test(content) ? " " : "";
    return ticks + padding + content + padding + ticks;
}

function text(value) {
    return String(value).trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/([\\*[\]])/g, "\\$1");
}

function table(headers, rows) {
    const line = cells => "| " + cells.map(cell => String(cell).trim()
        .replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\r?\n+/g, " ")).join(" | ") + " |";
    return [headers, headers.map(() => "---"), ...rows].map(line).join("\n");
}

function slug(heading) {
    return heading.toLowerCase().replace(/[^a-z0-9_ -]/g, "").replace(/ /g, "-");
}

function markdown(repository) {
    const repo = "https://github.com/" + repository;
    const wiki = repo + "/wiki/";
    const page = (label, id, anchor = "") => `[${label}](${wiki}${id}${anchor ? "#" + anchor : ""})`;
    const opLink = (op, label = code(`${op.method} ${op.route}`)) => page(label, op.group, op.anchor);
    const source = (label, file) => {
        const path = file.split("/").map(encodeURIComponent).join("/");
        return `[${label}](${repo}/${file.endsWith("/") ? "tree" : "blob"}/main/${path})`;
    };
    const details = (label, body) => `<details>\n<summary>${text(label)}</summary>\n\n${body.trim()}\n\n</details>`;
    const fence = (language, body) => "```" + language + "\n" + body.trim() + "\n```";
    return {repo, wiki, page, opLink, source, details, fence, code, text, table, slug};
}

function guideHelpers({md, ops}) {
    function op(method, route, label) {
        const match = ops.find(entry => entry.method === method && entry.route === route);
        if (!match) throw new Error(`Missing operation ${method} ${route}`);
        return md.opLink(match, label);
    }

    return {...md, op, signIn: md.page("Bash sign-in", "Getting-Started", "sign-in-from-bash")};
}

module.exports = {markdown, guideHelpers};
