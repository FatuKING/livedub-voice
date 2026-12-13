import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, it } from "vitest";
import { buildManifest, verifyInstaller } from "./updater.mjs";

it("verifies a real Tauri signature and rejects altered bytes and versions", () => {
  const directory = mkdtempSync(join(tmpdir(), "livedub-updater-"));
  const key = join(directory, "test.key");
  const name = "LiveDub-Voice_1.2.3_x64-setup.exe";
  const installer = join(directory, name);
  const signer = (...args) =>
    execFileSync(
      process.execPath,
      [resolve("node_modules/@tauri-apps/cli/tauri.js"), "signer", ...args],
      {
        stdio: "ignore",
        env: { ...process.env, TAURI_SIGNING_PRIVATE_KEY_PASSWORD: "" },
      },
    );
  try {
    signer("generate", "--ci", "-w", key);
    const pubkey = readFileSync(key + ".pub", "utf8");
    writeFileSync(installer, "test bytes");
    signer("sign", "-f", key, "--app-version", "1.2.3", installer);
    const manifest = buildManifest(directory, "1.2.3", pubkey, {
      en: "New",
      es: "Nuevo",
    });
    const platform = manifest.platforms["windows-x86_64"];
    expect(platform.url).toBe(
      `https://github.com/FatuKING/livedub-voice/releases/download/v1.2.3/${name}`,
    );
    expect(manifest.notes_es).toBe("Nuevo");
    const bytes = readFileSync(installer);
    expect(() =>
      verifyInstaller(bytes, platform.signature, pubkey, "9.9.9"),
    ).toThrow(/version/);
    const forged = Buffer.from(
      Buffer.from(platform.signature, "base64")
        .toString()
        .replace("version:1.2.3", "version:9.9.9"),
    ).toString("base64");
    expect(() => verifyInstaller(bytes, forged, pubkey, "9.9.9")).toThrow(
      /verification/,
    );
    expect(() =>
      verifyInstaller(bytes, platform.signature, "bad", "1.2.3"),
    ).toThrow(/key/);
    writeFileSync(installer, "modified");
    expect(() => buildManifest(directory, "1.2.3", pubkey)).toThrow(
      /verification/,
    );
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}, 20000);
