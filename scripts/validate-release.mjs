import { execFileSync } from "node:child_process";
import fs from "node:fs";

const SEMVER = /^\d+\.\d+\.\d+$/;
const REQUIRED_ROOT_FILES = [
  "main.js",
  "manifest.json",
  "styles.css",
  "versions.json",
  "README.md",
  "LICENSE",
];
const FORBIDDEN_RELEASE_STRINGS = ["收集箱", "Z-归档"];

function fail(message) {
  console.error(`Release validation failed: ${message}`);
  process.exit(1);
}

function readJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    fail(`${filePath} is missing or is not valid JSON (${error.message})`);
  }
}

for (const filePath of REQUIRED_ROOT_FILES) {
  if (!fs.existsSync(filePath)) {
    fail(`${filePath} is required at the repository root`);
  }
  if (fs.statSync(filePath).size === 0) {
    fail(`${filePath} is empty`);
  }
}

const manifest = readJson("manifest.json");
const versions = readJson("versions.json");
const pkg = readJson("package.json");

for (const key of ["id", "name", "version", "minAppVersion", "description", "author"]) {
  if (typeof manifest[key] !== "string" || manifest[key].trim() === "") {
    fail(`manifest.json is missing a non-empty "${key}"`);
  }
}

if (typeof manifest.isDesktopOnly !== "boolean") {
  fail('manifest.json "isDesktopOnly" must be a boolean');
}

if (!SEMVER.test(manifest.version)) {
  fail(`manifest.json version must be x.y.z, got "${manifest.version}"`);
}

if (!SEMVER.test(manifest.minAppVersion)) {
  fail(`manifest.json minAppVersion must be x.y.z, got "${manifest.minAppVersion}"`);
}

if (manifest.id.includes("obsidian")) {
  fail('manifest.json id cannot contain "obsidian"');
}

if (pkg.version !== manifest.version) {
  fail(
    `package.json version "${pkg.version}" must match manifest.json version "${manifest.version}"`
  );
}

if (!(manifest.version in versions)) {
  fail(`versions.json is missing an entry for "${manifest.version}"`);
}

if (versions[manifest.version] !== manifest.minAppVersion) {
  fail(
    `versions.json["${manifest.version}"] must be the minAppVersion string "${manifest.minAppVersion}"`
  );
}

for (const [pluginVersion, minAppVersion] of Object.entries(versions)) {
  if (!SEMVER.test(pluginVersion) || typeof minAppVersion !== "string" || !SEMVER.test(minAppVersion)) {
    fail(
      `versions.json entries must map plugin version x.y.z to minAppVersion x.y.z, got "${pluginVersion}": ${JSON.stringify(minAppVersion)}`
    );
  }
}

const releaseTag = process.env.RELEASE_TAG || process.argv[2] || "";
if (releaseTag) {
  if (!SEMVER.test(releaseTag)) {
    fail(`release tag must be x.y.z without a "v" prefix, got "${releaseTag}"`);
  }
  if (releaseTag !== manifest.version) {
    fail(`release tag "${releaseTag}" must match manifest.json version "${manifest.version}"`);
  }
}

try {
  execFileSync(process.execPath, ["--check", "main.js"], { stdio: "inherit" });
} catch {
  fail("main.js failed Node syntax check");
}

const mainJs = fs.readFileSync("main.js", "utf8");
for (const forbidden of FORBIDDEN_RELEASE_STRINGS) {
  if (mainJs.includes(forbidden)) {
    fail(`main.js still contains vault-specific release string "${forbidden}"`);
  }
}

console.log(
  `Release validation passed for ${manifest.id}@${manifest.version} (minAppVersion ${manifest.minAppVersion})`
);
