// Decide before reserving a Windows runner or exposing the signing key.
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FILES, checkVersions, parseVersion } from "./version.mjs";

export function releaseMode({ event, ref, version, previous, tagCommit, sha }) {
  if (event !== "push") return "preview";

  if (ref === "refs/heads/main") {
    if (!previous) throw new Error("Missing previous main version");
    if (parseVersion(previous) === version) return "skip";
  } else if (ref !== `refs/tags/v${version}`) {
    throw new Error(`${ref} does not match v${version}`);
  }

  if (tagCommit && tagCommit !== sha) {
    throw new Error(`v${version} already points at another commit`);
  }
  return "publish";
}

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function main() {
  const {
    GITHUB_EVENT_NAME: event,
    GITHUB_REF: ref,
    GITHUB_SHA: sha,
    BEFORE,
  } = process.env;
  const texts = Object.fromEntries(
    FILES.map(({ path }) => [path, readFileSync(path, "utf8")]),
  );
  const version = checkVersions(texts);
  const tag = `v${version}`;
  let previous, tagCommit;
  if (event === "push") {
    if (ref === "refs/heads/main") {
      // A merge can contain multiple commits. Compare both ends of the push.
      if (!/^[a-f0-9]{40}$/.test(BEFORE))
        throw new Error("Invalid previous SHA");
      previous = JSON.parse(git("show", `${BEFORE}:package.json`)).version;
    } else {
      git("merge-base", "--is-ancestor", sha, "origin/main");
    }
    if (git("tag", "--list", tag)) {
      tagCommit = git("rev-parse", `refs/tags/${tag}^{commit}`);
    }
  }
  const mode = releaseMode({ event, ref, version, previous, tagCommit, sha });
  const outputs = { mode, version, tag, prerelease: version.includes("-") };
  console.log(`${ref}: ${previous ?? "—"} → ${tag} (${mode})`);
  for (const [key, value] of Object.entries(outputs)) {
    appendFileSync(process.env.GITHUB_OUTPUT, `${key}=${value}\n`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
