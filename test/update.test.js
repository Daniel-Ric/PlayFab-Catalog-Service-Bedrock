const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const {execFileSync} = require("node:child_process");
const {update} = require("../src/scripts/update");

test("interactive updater checks out only a confirmed release and recovers from failed installs", async t => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "catalog-update-"));
    t.after(() => fs.rmSync(cwd, {recursive: true, force: true}));
    const run = (...args) => execFileSync("git", args, {cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"]}).trim();
    run("init", "-b", "preview");
    const commit = name => run("-c", "user.name=Test", "-c", "user.email=test@example.com",
        "commit", "--no-gpg-sign", "--allow-empty", "-m", name);
    commit("stable");
    const stable = {tag_name: "v2.0.0"};
    const preview = {tag_name: "v2.1.0-preview.1"};
    run("tag", stable.tag_name);
    commit("preview");
    run("tag", preview.tag_name);
    const head = run("rev-parse", "HEAD");
    const service = {
        getLocalVersionInfo: () => ({repository: {htmlUrl: cwd, fullName: "test/catalog"}}),
        getPublishedChannels: () => ({stable, preview}),
        getReleaseCommit: tag => ({type: "commit", sha: run("rev-parse", tag)})
    };
    let installs = 0;
    const options = {
        service,
        run: (...args) => {
            if (args[0] === "fetch") {
                assert.deepEqual(args.slice(1), ["--no-tags", cwd + ".git", "refs/tags/v2.0.0:refs/tags/v2.0.0"]);
                return "";
            }
            return run(...args);
        },
        ask: () => ({tag: stable.tag_name, confirmed: true}),
        ci: () => { installs++; }
    };
    assert.match(await update({...options, ask: () => ({})}), /Cancelled/);
    assert.match(await update({...options, ask: () => ({tag: stable.tag_name, confirmed: false})}), /Cancelled/);
    assert.match(await update({...options, ask: () => ({tag: preview.tag_name})}), /already installed/);
    const dirty = path.join(cwd, "local.txt");
    fs.writeFileSync(dirty, "save me");
    await assert.rejects(update(options), /stash/);
    fs.unlinkSync(dirty);
    assert.equal(installs, 0);
    await assert.rejects(update({...options, ci: () => {
        if (++installs === 1) throw new Error("install failed");
    }}), /install failed/);
    assert.equal(installs, 2);
    assert.equal(run("branch", "--show-current"), "preview");
    assert.equal(run("rev-parse", "HEAD"), head);
    assert.match(await update(options), /Installed v2.0.0/);
    assert.equal(run("rev-parse", "HEAD"), run("rev-parse", stable.tag_name));
    assert.equal(run("rev-parse", "refs/heads/preview"), head);
    assert.equal(run("branch", "--show-current"), "");
});
