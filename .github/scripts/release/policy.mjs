import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";

export const config = JSON.parse(readFileSync(new URL("../../release.config.json", import.meta.url)));
export const git = (...args) => execFileSync("git", args, {encoding: "utf8", maxBuffer: 32 * 1024 * 1024}).trim();
export const repo = process.env.GITHUB_REPOSITORY;
export const branch = process.env.GITHUB_REF_NAME;
export const sha = process.env.GITHUB_SHA;
export const preview = branch === "preview";

export function checkContext() {
    if (![config.stable, "preview"].includes(branch) || process.env.GITHUB_REF !== `refs/heads/${branch}` ||
        sha !== git("rev-parse", "HEAD") || !/^[\w.-]+\/[\w.-]+$/.test(repo)) {
        throw new Error("Invalid release context");
    }
}

export async function api(path, method = "GET", data, optional = false) {
    const response = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
        method,
        headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
            "Content-Type": "application/json"
        },
        body: data ? JSON.stringify(data) : undefined,
        signal: AbortSignal.timeout(30000)
    });
    if (response.status === 404 && optional) return null;
    if (!response.ok) throw new Error(`GitHub ${method} ${path} failed (${response.status})`);
    return response.status === 204 ? null : response.json();
}

const version = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-preview\.([1-9]\d*))?$/;

function parts(tag) {
    const match = version.exec(tag);
    if (!match) throw new Error(`Invalid release tag ${tag}`);
    return match.slice(1).map(value => value ? BigInt(value) : null);
}

export function compare(a, b) {
    const left = parts(a);
    const right = parts(b);
    for (let i = 0; i < left.length; i++) {
        if (left[i] === right[i]) continue;
        if (left[i] === null) return 1;
        if (right[i] === null) return -1;
        return left[i] > right[i] ? 1 : -1;
    }
    return 0;
}

export async function published() {
    const tags = [];
    for (let page = 1; ; page++) {
        const batch = await api(`releases?per_page=100&page=${page}`);
        for (const release of batch) {
            const tag = release.tag_name;
            if (!release.draft && version.test(tag) && release.prerelease === tag.includes("-preview.")) tags.push(tag);
        }
        if (batch.length < 100) break;
    }
    return tags.sort((a, b) => compare(b, a));
}

export function baselines(tags) {
    const stable = tags.find(tag => !tag.includes("-preview."));
    if (!stable) throw new Error("No published stable release found");
    const base = preview ? tags.find(tag => {
        return git("merge-base", tag, sha) === git("rev-parse", tag + "^{commit}");
    }) : stable;
    if (!base) throw new Error("Merge the stable branch into preview to establish a release baseline");
    git("merge-base", "--is-ancestor", base, sha);
    return {stable, base, tags};
}

export function nextTag(stable, base, bump, tags, override = "") {
    let [major, minor, patch] = parts(stable);
    if (bump === "major") {
        major++;
        minor = patch = 0n;
    } else if (bump === "minor") {
        minor++;
        patch = 0n;
    } else {
        patch++;
    }
    let tag = `v${major}.${minor}.${patch}`;
    const previous = preview ? tags.find(value => value.includes("-preview.")) : null;
    const floor = previous && compare(previous, base) > 0 ? previous : base;
    if (compare(floor, tag) > 0) tag = floor.split("-")[0];
    if (override) {
        if (override.includes("-") || compare("v" + override, tag) < 0) throw new Error("Version below required bump");
        tag = "v" + override;
    }
    if (preview) {
        const last = tags.find(value => value.startsWith(tag + "-preview."));
        const sequence = last ? parts(last)[3] + 1n : 1n;
        tag += `-preview.${sequence}`;
    }
    if (compare(tag, floor) <= 0) throw new Error("Release version must increase");
    return tag;
}
