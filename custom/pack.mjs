/**
 * pack.mjs <version>: pack this fork's Matter server as one file that npm can install, as custom-out/matter-server.tgz.
 *
 * Packages this fork changes travel inside it; the unchanged ones come from npm in the upstream version.
 * Run after `npm run build-only`. The add-on installs it through its "matter_server_version" option.
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const version = process.argv[2];
const run = (command, ...args) => execFileSync(command, args, { encoding: "utf8" }).trim();
const git = (...args) => run("git", ...args);
const read = folder => JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));

let base = "HEAD";
while (/^Custom-(Feature|Release): /m.test(git("log", "-1", "--format=%B", base))) base += "^";
const upstream = git("describe", "--tags", "--exact-match", "--match", "v[0-9]*", base).slice(1);

const changed = new Set(git("diff", "--name-only", base, "HEAD", "--", "packages").split("\n").map(f => f.split("/")[1]));
const packages = readdirSync("packages").filter(name => {
    try { return !read(`packages/${name}`).private; } catch { return false; }
});
const inside = packages.filter(name => changed.has(name) && name !== "matter-server");
for (const name of changed) {
    if (name && !packages.includes(name)) throw new Error(`packages/${name} is not a published package`);
}

const out = "custom-out";
rmSync(out, { recursive: true, force: true });
const own = new Map(packages.map(name => [read(`packages/${name}`).name, upstream]));

function stage(name, target, stagedVersion) {
    const source = `packages/${name}`;
    mkdirSync(target, { recursive: true });
    for (const entry of ["dist", "src", "README.md"]) {
        try { cpSync(join(source, entry), join(target, entry), { recursive: true }); } catch (error) {
            if (entry === "dist" || error.code !== "ENOENT") throw error;
        }
    }
    const manifest = read(source);
    manifest.version = stagedVersion;
    delete manifest.devDependencies;
    delete manifest.scripts;
    for (const dependency of Object.keys(manifest.dependencies ?? {})) {
        if (own.has(dependency)) manifest.dependencies[dependency] = own.get(dependency);
    }
    return manifest;
}

const save = (target, manifest) => writeFileSync(join(target, "package.json"), `${JSON.stringify(manifest, null, 4)}\n`);
const server = `${out}/package`;
const manifest = stage("matter-server", server, version);
for (const name of inside) {
    const { name: id } = read(`packages/${name}`);
    const target = `${server}/node_modules/${id}`;
    save(target, stage(name, target, upstream));
    manifest.dependencies[id] = upstream;
}
manifest.bundleDependencies = inside.map(name => read(`packages/${name}`).name);
save(server, manifest);
run("tar", "czf", `${out}/matter-server.tgz`, "-C", out, "package");
console.log(`matter-server ${version} on ${upstream}, with our own: ${manifest.bundleDependencies.join(", ") || "nothing else"}`);
