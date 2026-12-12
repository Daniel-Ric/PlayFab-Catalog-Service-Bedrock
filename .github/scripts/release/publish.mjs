import {readFileSync} from "node:fs";
import {api, baselines, branch, checkContext, compare, config, git, preview, published, sha} from "./policy.mjs";

async function syncChangelog(tag, release) {
    const heading = `## ${tag.slice(1)} (`;
    for (let attempt = 1; attempt <= 3; attempt++) {
        const file = await api(`contents/CHANGELOG.md?ref=${branch}`);
        const previous = Buffer.from(file.content, "base64").toString("utf8").replace(/\r\n/g, "\n");
        if (previous.split("\n").some(line => line.startsWith(heading))) return;
        const entry = `${heading}${release.published_at.slice(0, 10)})\n\n${release.body.replace(/^## What's new\s*/, "").trim()}`;
        const body = previous.replace(/^# Changelog\s*/, "").trimStart();
        const content = Buffer.from(`# Changelog\n\n${entry}\n\n${body}`).toString("base64");
        try {
            await api("contents/CHANGELOG.md", "PUT", {
                message: "chore(release): update changelog [skip release]",
                content, sha: file.sha, branch
            });
            return;
        } catch (error) {
            if (attempt === 3 || !error.message.includes("(409)")) throw error;
        }
    }
}

async function current() {
    return (await api(`git/ref/heads/${branch}`)).object.sha === sha;
}

async function publish(plan) {
    checkContext();
    if (!await current()) return console.log("Skipping superseded build");
    const {stable, base} = baselines(await published());
    if (!preview) {
        const last = await api(`releases/tags/${stable}`);
        await syncChangelog(stable, last);
    }
    if (!plan) return;
    const {tag, body} = plan;
    if (plan.sha !== sha || plan.preview !== preview || tag.includes("-preview.") !== preview ||
        compare(tag, base) <= 0 || plan.stable !== stable || plan.base !== base) {
        throw new Error("Release context changed. Rebuild the release plan.");
    }
    if (!await current()) return console.log("Branch moved during preparation");
    const ref = await api(`git/ref/tags/${tag}`, "GET", undefined, true);
    if (ref && (ref.object.type !== "commit" || ref.object.sha !== sha)) throw new Error(`Conflicting tag ${tag}`);
    const drafts = await api("releases?per_page=100");
    const existing = drafts.find(release => release.tag_name === tag);
    if (existing && (!existing.draft || existing.target_commitish !== sha)) throw new Error(`Release ${tag} already exists`);
    const draft = await api(existing ? `releases/${existing.id}` : "releases", existing ? "PATCH" : "POST", {
        name: `${config.name} ${tag.slice(1)}`,
        tag_name: tag,
        target_commitish: sha,
        draft: true,
        prerelease: preview,
        body
    });
    const latest = baselines(await published());
    if (!await current() || latest.base !== base || latest.stable !== stable) {
        if (!existing) await api(`releases/${draft.id}`, "DELETE");
        return console.log("Skipping superseded draft");
    }
    if (!ref) await api("git/refs", "POST", {ref: `refs/tags/${tag}`, sha});
    const release = await api(`releases/${draft.id}`, "PATCH", {
        draft: false, prerelease: preview, make_latest: preview ? "false" : "true"
    });
    console.log(`Published ${release.html_url}`);
    if (!preview) await syncChangelog(tag, release);
}

await publish(JSON.parse(readFileSync("release-plan.json", "utf8")));
