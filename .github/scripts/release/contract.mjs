import {execFileSync} from "node:child_process";
import {mkdtempSync, readFileSync, rmdirSync} from "node:fs";
import {join, resolve} from "node:path";
import {pathToFileURL} from "node:url";

function readSpec(directory, file) {
    const script = `
        const module = await import(process.argv[1]);
        const spec = module.swaggerSpec ?? module.default.getOpenApiSpec();
        if (!Object.keys(spec.paths).length) throw new Error("Missing OpenAPI paths");
        process.stdout.write(JSON.stringify(spec));
    `;
    const output = execFileSync(process.execPath, ["--input-type=module", "-e", script, pathToFileURL(resolve(directory, file)).href], {
        cwd: directory,
        maxBuffer: 32 * 1024 * 1024,
        env: {
            PATH: process.env.PATH,
            SystemRoot: process.env.SystemRoot,
            NODE_ENV: "test",
            DOTENV_CONFIG_PATH: "release-no-dotenv",
            JWT_SECRET: "release-contract-placeholder",
            CLIENT_ID: "release-client"
        }
    });
    return JSON.parse(output);
}

export function loadContracts(base, file) {
    const current = readSpec(".", file);
    const parent = mkdtempSync(resolve(".api-contract-"));
    const directory = join(parent, "baseline");
    try {
        execFileSync("git", ["worktree", "add", "--quiet", "--detach", directory, base]);
        try {
            if (!readFileSync("package-lock.json").equals(readFileSync(join(directory, "package-lock.json")))) {
                execFileSync("npm", ["ci", "--ignore-scripts", "--no-audit", "--no-fund", "--loglevel=error"], {
                    cwd: directory,
                    shell: process.platform === "win32",
                    env: {PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, HOME: process.env.HOME,
                        USERPROFILE: process.env.USERPROFILE, LOCALAPPDATA: process.env.LOCALAPPDATA}
                });
            }
            return [readSpec(directory, file), current];
        } finally {
            execFileSync("git", ["worktree", "remove", "--force", directory]);
        }
    } finally {
        rmdirSync(parent);
    }
}

function expand(spec, value, seen = new Set()) {
    if (Array.isArray(value)) return value.map(item => expand(spec, item, seen));
    if (!value || typeof value !== "object") return value;
    const ref = value.$ref;
    if (ref?.startsWith("#/") && !seen.has(ref)) {
        const target = ref.slice(2).split("/").reduce((node, key) => node?.[key.replaceAll("~1", "/").replaceAll("~0", "~")], spec);
        if (target) return expand(spec, target, new Set([...seen, ref]));
    }
    const result = {};
    for (const key of Object.keys(value).sort()) {
        result[key] = expand(spec, value[key], seen);
    }
    return result;
}

function operations(spec) {
    const result = new Map();
    for (const [path, item] of Object.entries(spec.paths)) {
        for (const [method, operation] of Object.entries(item)) {
            if (!/^(get|post|put|delete|patch|head|options|trace)$/.test(method)) continue;
            const key = `${method.toUpperCase()} ${path}`;
            const parameters = expand(spec, [...(item.parameters || []), ...(operation.parameters || [])]);
            const params = Object.fromEntries(parameters.map(param => [`${param.in}:${param.name}`, {
                required: Boolean(param.required), schema: param.schema
            }]));
            const body = expand(spec, operation.requestBody);
            const responses = expand(spec, operation.responses || {});
            result.set(key, {
                params,
                body: body?.content?.["application/json"]?.schema,
                required: Boolean(body?.required),
                responses: Object.fromEntries(Object.entries(responses).map(([code, response]) =>
                    [code, response.content?.["application/json"]?.schema ?? null])),
                security: expand(spec, operation.security ?? spec.security ?? []),
                summary: operation.summary || ""
            });
        }
    }
    return result;
}

function contractShape(value, dictionary = false) {
    if (Array.isArray(value)) return value.map(item => contractShape(item));
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(Object.keys(value).sort()
        .filter(key => dictionary || !["description", "title", "example", "examples", "externalDocs"].includes(key))
        .map(key => [key, contractShape(value[key], key === "properties")]));
}

function changed(left, right) {
    return JSON.stringify(contractShape(left)) !== JSON.stringify(contractShape(right));
}

function incompatible(before, after, input) {
    if (!before || !after) return false;
    if (before.type && after.type && before.type !== after.type) return true;
    if ((input && before.nullable && !after.nullable) || (!input && !before.nullable && after.nullable)) return true;
    if (!input && before.enum && (!after.enum || after.enum.some(value => !before.enum.includes(value)))) return true;
    if (before.format && after.format && before.format !== after.format) return true;
    if (input && after.additionalProperties === false && before.additionalProperties !== false) return true;
    if (input && after.pattern && before.pattern !== after.pattern) return true;
    if (input && ["minLength", "minimum", "minItems"].some(key => after[key] > (before[key] ?? -Infinity))) return true;
    if (input && ["maxLength", "maximum", "maxItems"].some(key => after[key] < (before[key] ?? Infinity))) return true;
    const oldRequired = before.required || [];
    const newRequired = after.required || [];
    if (input && newRequired.some(key => !oldRequired.includes(key))) return true;
    if (!input && oldRequired.some(key => !newRequired.includes(key))) return true;
    if (input && after.enum && (!before.enum || before.enum.some(value => !after.enum.includes(value)))) return true;
    return Object.entries(before.properties || {}).some(([key, schema]) =>
        !after.properties?.[key] || incompatible(schema, after.properties[key], input)) ||
        Boolean(before.items && after.items && incompatible(before.items, after.items, input));
}

export function compareContracts(before, after) {
    const old = operations(before);
    const current = operations(after);
    const changes = [];
    for (const [key, prev] of old) {
        const next = current.get(key);
        if (!next) {
            changes.push({key, description: "Removed endpoint", bump: "major"});
            continue;
        }
        const details = [];
        let breaking = false;
        if (changed(prev.security, next.security)) {
            details.push("Authentication changed");
            breaking = true;
        }
        for (const [name, param] of Object.entries(next.params)) {
            const previous = prev.params[name];
            if (!changed(previous, param)) continue;
            details.push(`${previous ? "Changed" : "Added"} ${param.required ? "required" : "optional"} ${name}`);
            if ((param.required && !previous?.required) || incompatible(previous?.schema, param.schema, true)) breaking = true;
        }
        for (const name of Object.keys(prev.params)) {
            if (!next.params[name]) {
                details.push(`Removed ${name}`);
                breaking = true;
            }
        }
        if (changed(prev.body, next.body) || prev.required !== next.required) {
            const added = (next.body?.required || []).filter(key => !prev.body?.required?.includes(key));
            details.push(added.length ? "New required fields: " + added.join(", ") : "Request body changed");
            if ((!prev.required && next.required) || (prev.body && !next.body) || incompatible(prev.body, next.body, true)) breaking = true;
        }
        if (changed(prev.responses, next.responses)) {
            details.push("Response schema changed");
            if (Object.entries(prev.responses).some(([code, schema]) => !(code in next.responses) ||
                (schema && !next.responses[code]) || incompatible(schema, next.responses[code], false))) breaking = true;
        }
        if (details.length) changes.push({key, description: details.join(", "), bump: breaking ? "major" : "minor"});
    }
    for (const [key, operation] of current) {
        if (!old.has(key)) changes.push({key, description: operation.summary || "New endpoint", bump: "minor"});
    }
    return changes;
}
