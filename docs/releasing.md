# Releasing

Merging a version bump into `main` starts the [Release workflow](../.github/workflows/release.yml). It builds and signs the Windows installer, creates the tag at the merged commit and publishes the GitHub Release. Merges with an unchanged app version leave the current release alone.

## Windows updater

Before the first signed release, configure the Actions repository secret `TAURI_SIGNING_PRIVATE_KEY` with the complete Tauri signing key matching `plugins.updater.pubkey` in `src-tauri/tauri.conf.json`. This workflow uses an empty signing password. Keep the key outside the repository and store an encrypted backup separately. Losing the key breaks the upgrade path for existing installs. Never rotate it without a transition release signed with the previous key.

Add plain-text English and Spanish highlights to `.github/update-notes.json` under the version without the leading `v`. Missing translations use a generic notice. The Windows release job signs the versioned NSIS executable with `--app-version`. It verifies the installer and the signed version with the app's public key before generating `latest.json`. Missing or mismatched signing keys block publication. PRs and manual builds never receive the release key.

Release builds check `releases/latest/download/latest.json` after startup and setup. Version 0.1.0 has no feed or updater. Users need to run the first updater-enabled installer manually. Until the first feed is published, manual checks report an error. To smoke-test an upgrade, use a clean Windows user with an older updater-enabled build, postpone the prompt, then accept under Settings. Confirm one restart, preserved data and no second offer. During translation, installation must be blocked.

## Cutting a release

1. **Bump the version** on the branch you want to release. For example, to prepare 0.2.1 in a separate PR, run

   ```bash
   git switch main && git pull
   git switch -c chore/release-0.2.1
   pnpm version:bump 0.2.1
   pnpm version:check v0.2.1
   git commit -am "chore: release 0.2.1"
   git push -u origin chore/release-0.2.1
   ```

   `pnpm version:bump` writes the version into the four files that carry it: `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` and the app's entry in `src-tauri/Cargo.lock`. To do it by hand, edit the first three and run `cargo check` in `src-tauri/`, which updates the lock file; `pnpm version:check` says whether they agree.

2. **Review the PR and merge it** once the checks and installer preview pass. Include translated highlights in `.github/update-notes.json`. The preview contains the installer, `SHA256SUMS.txt` and release notes.

3. **Watch the Release run** in Actions. It compares the version before the entire push with the version in the merged files. After signing succeeds, the publish job creates `v0.2.1` and the [release](https://github.com/FatuKING/livedub-voice/releases) in the same run. The release includes the signed updater feed and both installer filenames.

4. **Smoke-test the published installer** on a clean Windows user (see "Icons and installer" in [CONTRIBUTING.md](../CONTRIBUTING.md)).

## Recovery

Re-run the failed workflow after resolving the cause. Check for a partial draft before retrying a failed upload. Published assets stay unchanged on retries. Use a new patch version for a corrected installer.

If a version bump missed the automatic trigger, a maintainer can still push a matching `vX.Y.Z` tag at the exact commit on `main`. The workflow rejects mismatched tags, tags pointing to another commit and attempts to move the stable feed to an older version.

## Pre-releases

A tag with a pre-release suffix — `v0.2.0-beta.1`, `v0.2.0-rc.1` — publishes a GitHub **pre-release**. Bump the files to `0.2.0-beta.1` the same way. Pre-releases are never marked "Latest", so `releases/latest` and the landing page keep pointing at the last stable version.

## Release assets and links

| Asset                                       | What it is                                                                       |
| ------------------------------------------- | -------------------------------------------------------------------------------- |
| `LiveDub-Voice_<version>_x64-setup.exe`     | The NSIS installer                                                               |
| `LiveDub-Voice_x64-setup.exe`               | The same file under a name that never changes                                    |
| `latest.json`                               | Windows x64 update feed with release highlights and the signature                |
| `LiveDub-Voice_<version>_x64-setup.exe.sig` | Tauri updater signature bound to the version                                     |
| `SHA256SUMS.txt`                            | SHA-256 of both installers, in `sha256sum -c` format (also in the release notes) |

The names never contain spaces (the Tauri bundler's own name, `LiveDub Voice_<version>_x64-setup.exe`, is renamed). Links that keep working across releases:

- Latest release page: `https://github.com/FatuKING/livedub-voice/releases/latest`
- Latest installer, straight download: `https://github.com/FatuKING/livedub-voice/releases/latest/download/LiveDub-Voice_x64-setup.exe`
- A specific version: `https://github.com/FatuKING/livedub-voice/releases/download/v0.2.0/LiveDub-Voice_0.2.0_x64-setup.exe`

`releases/latest/download/<name>` only works with a name that is the same in every release, which is why the version-less copy exists. The landing page's "Download" button can use the straight link; the release page is the fallback that also shows the notes.

## Release notes

The notes start with a fixed header from [`.github/release-notes.md`](../.github/release-notes.md) (download link, requirements, the SmartScreen note and the checksums) and continue with GitHub's generated notes: the PRs merged since the previous tag and new contributors. Good PR titles make good release notes. To change the header, edit that file; `{{VERSION}}`, `{{TAG}}` and `{{REPOSITORY}}` are filled in by the workflow.

To fix the notes of a published release, edit them on GitHub.

## Dry runs

The `build` job runs without publishing when:

- a PR changes the release workflow, the notes header, update highlights, `scripts/release-plan.mjs`, `scripts/updater.mjs`, `src-tauri/src/updates.rs`, `scripts/version.mjs`, `src-tauri/tauri.conf.json` or `src-tauri/installer/`;
- someone starts the workflow by hand (_Actions → Release → Run workflow_, on any branch).

Only version changes pushed to `main` and matching recovery tags run the `publish` job. Only this job can write to the repository.

A manual run on `main` also warms the Rust build cache that tag builds use.

## Code signing

Tauri verifies updater signatures inside the app. The installer still lacks a Windows Authenticode certificate, so SmartScreen may warn on first run. When a code-signing certificate exists: add the signing step marked `TODO(code signing)` in the workflow (Tauri's `bundle.windows.signCommand` or `certificateThumbprint`, secrets only in the `build` job), and drop the SmartScreen note from the release notes header and the README.
