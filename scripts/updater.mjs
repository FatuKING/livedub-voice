// Build the Windows update feed only after checking the signature against the
// public key embedded in the app. A misconfigured signing secret must fail CI.
import { Buffer } from "node:buffer";
import { createHash, verify } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseVersion } from "./version.mjs";

function decodeLines(text) {
  return Buffer.from(text, "base64").toString("utf8").split(/\r?\n/);
}

// Tauri uses Minisign's prehashed Ed25519 format. The second signature
// authenticates the trusted comment, including --app-version.
export function verifyInstaller(installer, signature, pubkey, version) {
  const key = Buffer.from(decodeLines(pubkey)[1] ?? "", "base64");
  const [, encoded, comment, global] = decodeLines(signature);
  const packet = Buffer.from(encoded ?? "", "base64");
  const prefix = "trusted comment: ";
  if (
    key.length !== 42 ||
    packet.length !== 74 ||
    packet.toString("ascii", 0, 2) !== "ED" ||
    !key.subarray(2, 10).equals(packet.subarray(2, 10)) ||
    !comment?.startsWith(prefix) ||
    !global
  ) {
    throw new Error("Invalid signature or wrong updater key");
  }
  const trusted = comment.slice(prefix.length);
  if (
    trusted.split("\t").find((field) => field.startsWith("version:")) !==
    `version:${version}`
  ) {
    throw new Error("Incorrect signed version");
  }
  const publicKey = {
    key: {
      kty: "OKP",
      crv: "Ed25519",
      x: key.subarray(10).toString("base64url"),
    },
    format: "jwk",
  };
  const sig = packet.subarray(10);
  const hash = createHash("blake2b512").update(installer).digest();
  if (
    !verify(null, hash, publicKey, sig) ||
    !verify(
      null,
      Buffer.concat([sig, Buffer.from(trusted)]),
      publicKey,
      Buffer.from(global, "base64"),
    )
  ) {
    throw new Error("Updater signature verification failed");
  }
}

export function buildManifest(directory, input, pubkey, notes = {}) {
  const version = parseVersion(input);
  const name = `LiveDub-Voice_${version}_x64-setup.exe`;
  const file = join(directory, name);
  const signature = readFileSync(file + ".sig", "utf8").trim();
  verifyInstaller(readFileSync(file), signature, pubkey, version);
  return {
    version,
    notes: notes.en ?? "A new version of LiveDub Voice is ready to install.",
    notes_es:
      notes.es ?? "Hay una nueva versión de LiveDub Voice lista para instalar.",
    pub_date: new Date().toISOString(),
    platforms: {
      "windows-x86_64": {
        signature,
        url: `https://github.com/FatuKING/livedub-voice/releases/download/v${version}/${name}`,
      },
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const config = JSON.parse(readFileSync("src-tauri/tauri.conf.json", "utf8"));
  const notes = JSON.parse(readFileSync(".github/update-notes.json", "utf8"));
  const version = parseVersion(process.argv[2]);
  if (version !== config.version)
    throw new Error("App and update versions differ");
  const manifest = buildManifest(
    "out/assets",
    version,
    config.plugins.updater.pubkey,
    notes[version],
  );
  writeFileSync(
    "out/assets/latest.json",
    JSON.stringify(manifest, null, 2) + "\n",
  );
}
