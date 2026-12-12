const {execFileSync} = require("node:child_process");
const prompts = require("prompts");
const {versionUpdateService} = require("../services/versionUpdateService");

function git(...args) {
    return execFileSync("git", args, {encoding: "utf8"}).trim();
}

function install() {
    execFileSync(process.execPath, [process.env.npm_execpath, "ci"], {stdio: "inherit"});
}

async function update({service = versionUpdateService, ask = prompts, run = git, ci = install} = {}) {
    const {repository} = service.getLocalVersionInfo();
    const head = run("rev-parse", "HEAD");
    const branch = run("branch", "--show-current");
    const {stable, preview} = await service.getPublishedChannels();
    const choices = [
        {title: "Stable", release: stable},
        {title: "Preview", release: preview}
    ].map(({title, release}) => ({
        title: title + "  " + (release?.tag_name || "unavailable"),
        value: release?.tag_name,
        disabled: !release
    }));
    if (!stable && !preview) throw new Error("No published stable or preview release found.");
    const {tag} = await ask({
        type: "select", name: "tag", message: "Choose a release from " + repository.fullName,
        choices, initial: stable ? 0 : 1
    });
    if (!tag) return "Cancelled.";
    const commit = await service.getReleaseCommit(tag);
    if (commit?.type !== "commit" || !/^[a-f0-9]{40}$/i.test(commit.sha)) {
        throw new Error("Could not verify the release commit.");
    }
    if (head === commit.sha) return tag + " is already installed.";
    const {confirmed} = await ask({
        type: "confirm", name: "confirmed", initial: false,
        message: `Switch from ${branch || head} to ${tag} (${commit.shortSha}, detached HEAD) and run npm ci?`
    });
    if (!confirmed) return "Cancelled.";

    function checkWorkspace() {
        if (run("status", "--porcelain") || run("rev-parse", "HEAD") !== head ||
            run("branch", "--show-current") !== branch) {
            throw new Error("Working tree changed or contains unsaved work. Commit or stash changes first.");
        }
    }

    checkWorkspace();
    if (!branch && !run("tag", "--points-at", head)) {
        throw new Error("Save the detached commit on a branch before installing a release.");
    }
    const ref = "refs/tags/" + tag;
    run("fetch", "--no-tags", repository.htmlUrl + ".git", ref + ":" + ref);
    if (run("rev-parse", ref + "^{commit}") !== commit.sha) throw new Error("Release tag changed.");
    checkWorkspace();
    run("checkout", "--no-overwrite-ignore", "--detach", commit.sha);
    try {
        ci();
    } catch (error) {
        if (run("rev-parse", "HEAD") === commit.sha && !run("status", "--porcelain")) {
            run("checkout", "--no-overwrite-ignore", branch || head);
            ci();
        }
        throw error;
    }
    return `Installed ${tag}. Run npm start. Previous checkout: ${branch || head}.`;
}

if (require.main === module) {
    if (!process.stdin.isTTY || !process.stdout.isTTY || !process.env.npm_execpath) {
        console.error("Run npm run update in an interactive terminal.");
        process.exitCode = 1;
    } else {
        update().then(console.log).catch(error => {
            console.error(error.message);
            process.exitCode = 1;
        });
    }
}

module.exports = {update};
