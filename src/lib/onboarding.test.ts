import { invoke } from "@tauri-apps/api/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AudioDevice } from "./api";
import {
  ONBOARDING_STEPS,
  cableMicName,
  chooseOutputDevice,
  loadStartup,
  onboardingMode,
  preferredCable,
  virtualCableOutputs,
} from "./onboarding";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

const invokeMock = vi.mocked(invoke);

function device(
  id: string,
  name: string,
  kind: AudioDevice["kind"],
  isVirtualCable: boolean,
): AudioDevice {
  return { id, name, kind, isDefault: false, isVirtualCable };
}

const SPEAKERS = device("speakers", "Speakers (Realtek)", "output", false);
const CABLE_OUTPUT = device(
  "cable-out",
  "CABLE Output (VB-Audio Virtual Cable)",
  "input",
  true,
);
const VOICEMEETER = device(
  "vm",
  "VoiceMeeter Input (VB-Audio VoiceMeeter VAIO)",
  "output",
  true,
);
const CABLE_INPUT = device(
  "cable-in",
  "CABLE Input (VB-Audio Virtual Cable)",
  "output",
  true,
);

describe("onboardingMode", () => {
  it("shows the full setup on a first launch (no key yet)", () => {
    expect(
      onboardingMode({ onboardingCompleted: false }, { hasKey: false }),
    ).toBe("full");
  });

  it("shows the light setup to existing users who already have a key", () => {
    // A settings file migrated from version 4 has `onboardingCompleted: false`.
    expect(
      onboardingMode({ onboardingCompleted: false }, { hasKey: true }),
    ).toBe("light");
    expect(ONBOARDING_STEPS.light).toEqual(["start"]);
  });

  it("shows nothing once the setup was finished or skipped", () => {
    expect(
      onboardingMode({ onboardingCompleted: true }, { hasKey: false }),
    ).toBeNull();
    expect(
      onboardingMode({ onboardingCompleted: true }, { hasKey: true }),
    ).toBeNull();
  });
});

describe("loadStartup", () => {
  beforeEach(() => {
    invokeMock.mockReset();
  });

  function mockCore(
    settings: unknown,
    keyStatus: unknown,
    { keyFails = false } = {},
  ) {
    invokeMock.mockImplementation((command) => {
      if (command === "get_settings") return Promise.resolve(settings);
      if (command === "get_api_key_status")
        return keyFails
          ? // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
            Promise.reject({ code: "credential_store", message: "denied" })
          : Promise.resolve(keyStatus);
      return Promise.reject(new Error(`unexpected ${command}`));
    });
  }

  it("reads the app language and the setup to show", async () => {
    mockCore(
      { uiLanguage: "es", onboardingCompleted: false },
      { hasKey: false, last4: null },
    );

    await expect(loadStartup()).resolves.toEqual({
      uiLanguage: "es",
      onboarding: "full",
    });
  });

  it("skips the setup when it was completed", async () => {
    mockCore(
      { uiLanguage: "en", onboardingCompleted: true },
      { hasKey: true, last4: "abcd" },
    );

    await expect(loadStartup()).resolves.toEqual({
      uiLanguage: "en",
      onboarding: null,
    });
  });

  it("follows the OS and skips the setup without readable settings", async () => {
    invokeMock.mockRejectedValue(new Error("no core"));

    await expect(loadStartup()).resolves.toEqual({
      uiLanguage: "system",
      onboarding: null,
    });
  });

  it("shows the full setup when the key cannot be read", async () => {
    mockCore({ uiLanguage: "en", onboardingCompleted: false }, null, {
      keyFails: true,
    });

    await expect(loadStartup()).resolves.toEqual({
      uiLanguage: "en",
      onboarding: "full",
    });
  });
});

describe("virtual cables", () => {
  const devices = [SPEAKERS, CABLE_OUTPUT, VOICEMEETER, CABLE_INPUT];

  it("lists only the playback side of virtual cables", () => {
    expect(virtualCableOutputs(devices)).toEqual([VOICEMEETER, CABLE_INPUT]);
  });

  it("keeps the cable already chosen", () => {
    expect(preferredCable([VOICEMEETER, CABLE_INPUT], "vm")).toBe(VOICEMEETER);
  });

  it("prefers CABLE Input, then the first cable", () => {
    expect(preferredCable([VOICEMEETER, CABLE_INPUT], null)).toBe(CABLE_INPUT);
    expect(preferredCable([VOICEMEETER, CABLE_INPUT], "speakers")).toBe(
      CABLE_INPUT,
    );
    expect(preferredCable([VOICEMEETER], null)).toBe(VOICEMEETER);
    expect(preferredCable([], null)).toBeNull();
  });
});

describe("cableMicName", () => {
  const VOICEMEETER_MIC = device(
    "vm-out",
    "VoiceMeeter Output (VB-Audio VoiceMeeter VAIO)",
    "input",
    true,
  );

  it("names the recording side of the cable", () => {
    const devices = [CABLE_OUTPUT, VOICEMEETER_MIC, CABLE_INPUT, VOICEMEETER];
    expect(cableMicName(CABLE_INPUT, devices)).toBe("CABLE Output");
    expect(cableMicName(VOICEMEETER, devices)).toBe("VoiceMeeter Output");
  });

  it("uses the only virtual microphone when the names do not pair", () => {
    const line = device("line", "Line 1 (Virtual Audio Cable)", "output", true);
    const mic = device("mic", "Mic 1 (Virtual Audio Cable)", "input", true);
    expect(cableMicName(line, [line, mic])).toBe("Mic 1");
  });

  it("falls back to CABLE Output for VB-CABLE, else gives up", () => {
    expect(cableMicName(CABLE_INPUT, [CABLE_INPUT])).toBe("CABLE Output");
    expect(cableMicName(VOICEMEETER, [VOICEMEETER])).toBeNull();
  });
});

describe("chooseOutputDevice", () => {
  const SETTINGS = {
    incoming: { outputDeviceId: null, originalVolume: 20 },
    outgoing: { outputDeviceId: "cable", talkMode: "voiceDetection" },
  };

  beforeEach(() => {
    invokeMock.mockReset();
    invokeMock.mockImplementation((command, args) =>
      Promise.resolve(
        command === "get_settings"
          ? SETTINGS
          : (args as { settings: unknown }).settings,
      ),
    );
  });

  it("saves the output of one direction on top of the saved settings", async () => {
    await chooseOutputDevice("incoming", "headphones");

    expect(invokeMock).toHaveBeenCalledWith("save_settings", {
      settings: {
        ...SETTINGS,
        incoming: { ...SETTINGS.incoming, outputDeviceId: "headphones" },
      },
    });
  });

  it("saves nothing when the device is already the output", async () => {
    await chooseOutputDevice("outgoing", "cable");

    expect(invokeMock).not.toHaveBeenCalledWith(
      "save_settings",
      expect.anything(),
    );
  });
});
