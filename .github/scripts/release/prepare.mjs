import {appendFileSync, readFileSync, writeFileSync} from "node:fs";
import {compareContracts, loadContracts} from "./contract.mjs";
import {buildNotes, classify, dependencyChanges} from "./notes.mjs";
import {baselines, checkContext, config, git, nextTag, preview, published, repo, sha} from "./policy.mjs";

export function plan({stable, base}) {
    const range = `${base}..${sha}`;
    const history = git("log", "--reverse", "--no-merges", "--format=%H", range).split("\n").filter(Boolean);
    const commits = history.map(id => classify({
        subject: git("show", "-s", "--format=%s", id),
        body: git("show", "-s", "--format=%b", id),
        files: git("diff-tree", "--root", "--no-commit-id", "--name-only", "-r", id).split("\n").filter(Boolean)
    }, config.prefix)).filter(Boolean);
    const dependencies = dependencyChanges(JSON.parse(git("show", `${base}:package-lock.json`)), JSON.parse(readFileSync("package-lock.json")));
    const operations = compareContracts(...loadContracts(base, config.spec));
    const bumps = [...commits, ...operations].map(change => change.bump).filter(Boolean);
    if (!commits.length && !dependencies.length && !operations.length) return null;
    if (!preview && !bumps.length && !dependencies.length && process.env.GITHUB_EVENT_NAME !== "workflow_dispatch") return null;
    const bump = bumps.includes("major") ? "major" : bumps.includes("minor") ? "minor" : "patch";
    const tag = nextTag(stable, base, bump, process.env.GITHUB_RUN_NUMBER, process.env.INPUT_VERSION);
    const body = buildNotes({commits, operations, dependencies, config, repo, base, tag});
    if (body.length > 120000) throw new Error("Release notes exceed the GitHub release size limit");
    return {stable, base, tag, body, sha, preview};
}

if (process.argv[2] === "prepare") {
    checkContext();
    const release = plan(baselines(await published()));
    writeFileSync("release-plan.json", JSON.stringify(release));
    const summary = release ? `# ${config.name} ${release.tag}\n\n${release.body}` : "No publishable changes. Carrying notes forward.";
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + "\n");
    console.log(release ? `Prepared ${release.tag}` : summary);
}
