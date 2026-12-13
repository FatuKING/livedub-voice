import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ApiKeyStatus,
  AudioDevice,
  KeyValidation,
  Settings,
} from "../lib/api";
import type { OnboardingMode } from "../lib/onboarding";
import { render } from "../test/i18n";
import Onboarding from "./Onboarding";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));
vi.mock("@tauri-apps/plugin-opener", () => ({
  openUrl: vi.fn(() => Promise.resolve()),
}));

const invokeMock = vi.mocked(invoke);
const openUrlMock = vi.mocked(openUrl);

/** Fake key: never a real one. */
const FAKE_KEY = "sk-test-0000000000000000000000abcd";

const SETTINGS: Settings = {
  version: 8,
  uiLanguage: "en",
  incoming: {
    enabled: false,
    captionsOnly: false,
    targetLanguage: "es",
    sourceApp: { kind: "allExceptSelf" },
    outputDeviceId: null,
    originalVolume: 20,
  },
  outgoing: {
    enabled: false,
    captionsOnly: false,
    targetLanguage: "en",
    inputDeviceId: null,
    outputDeviceId: null,
    talkMode: "voiceDetection",
  },
  spendingCap: { dailyUsd: null, monthlyUsd: null },
  voiceActivity: { pauseWhenSilent: true, autoOffMinutes: 5 },
  hotkeys: { bindings: {}, soundCues: true },
  closeQuitsApp: false,
  trayNoticeShown: false,
  onboardingCompleted: false,
  overlay: {
    enabled: false,
    directions: "incoming",
    fontSize: 28,
    backgroundOpacity: 70,
    locked: true,
    bounds: null,
  },
};

const MIC: AudioDevice = {
  id: "mic",
  name: "Microphone (HyperX SoloCast)",
  kind: "input",
  isDefault: true,
  isVirtualCable: false,
};
const SPEAKERS: AudioDevice = {
  id: "speakers",
  name: "Speakers (Realtek(R) Audio)",
  kind: "output",
  isDefault: true,
  isVirtualCable: false,
};
const HEADPHONES: AudioDevice = {
  id: "headphones",
  name: "Headphones (WH-1000XM4 Stereo)",
  kind: "output",
  isDefault: false,
  isVirtualCable: false,
};
const CABLE: AudioDevice = {
  id: "cable",
  name: "CABLE Input (VB-Audio Virtual Cable)",
  kind: "output",
  isDefault: false,
  isVirtualCable: true,
};
const CABLE_MIC: AudioDevice = {
  id: "cable-mic",
  name: "CABLE Output (VB-Audio Virtual Cable)",
  kind: "input",
  isDefault: false,
  isVirtualCable: true,
};

interface Backend {
  settings?: Settings;
  /** Devices for every listing, or one list per call. */
  devices?: AudioDevice[] | AudioDevice[][];
  validation?: KeyValidation;
  keyStatus?: ApiKeyStatus;
}

/** Mocks the core; `save_settings` keeps what it gets, like the real store. */
function mockBackend({
  settings = SETTINGS,
  devices = [MIC, SPEAKERS],
  validation = { kind: "valid" },
  keyStatus = { hasKey: false, last4: null },
}: Backend = {}) {
  let current = settings;
  const lists = Array.isArray(devices[0])
    ? [...(devices as AudioDevice[][])]
    : null;
  invokeMock.mockImplementation((command, args) => {
    switch (command) {
      case "get_settings":
        return Promise.resolve(current);
      case "save_settings":
        current = (args as { settings: Settings }).settings;
        return Promise.resolve(current);
      case "complete_onboarding":
        current = { ...current, onboardingCompleted: true };
        return Promise.resolve(current);
      case "list_audio_devices":
        return Promise.resolve(
          lists ? (lists.length > 1 ? lists.shift() : lists[0]) : devices,
        );
      case "get_api_key_status":
        return Promise.resolve(keyStatus);
      case "save_api_key":
        return Promise.resolve({
          status: { hasKey: true, last4: "abcd" },
          validation,
        });
      default:
        return new Promise(() => {});
    }
  });
}

function renderOnboarding(mode: OnboardingMode = "full") {
  const onDone = vi.fn();
  render(<Onboarding mode={mode} onDone={onDone} />);
  return onDone;
}

function stepper() {
  return screen.getByRole("navigation", { name: "Setup steps" });
}

function next() {
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
}

/** Jumps to a step through the step indicator. */
function goTo(step: string) {
  fireEvent.click(within(stepper()).getByRole("button", { name: step }));
}

/** Matches a paragraph by its whole text, across inline elements such as `<strong>`. */
function paragraph(text: string) {
  return screen.getByText(
    (_, element) => element?.tagName === "P" && element.textContent === text,
  );
}

describe("Onboarding", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    openUrlMock.mockClear();
  });

  it("starts on the welcome step with a step indicator", () => {
    mockBackend();

    renderOnboarding();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Welcome to LiveDub Voice",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("LiveDub Voice translates your calls and games live."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("You hear others in your language"),
    ).toBeInTheDocument();
    expect(screen.getByText("Others hear you in theirs")).toBeInTheDocument();
    const steps = within(stepper()).getAllByRole("button");
    expect(steps.map((step) => step.textContent)).toEqual([
      "1Welcome",
      "2OpenAI API key",
      "3Headphones",
      "4Virtual mic",
      "5Privacy and guide",
    ]);
    expect(steps[0]).toHaveAttribute("aria-current", "step");
    expect(
      screen.queryByRole("button", { name: "Back" }),
    ).not.toBeInTheDocument();
  });

  it("moves between steps with Next and Back, focusing each title", () => {
    mockBackend();
    renderOnboarding();

    next();

    const title = screen.getByRole("heading", {
      level: 1,
      name: "Your OpenAI API key",
    });
    expect(title).toHaveFocus();
    expect(
      within(stepper()).getByRole("button", { name: "Welcome (done)" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Back" }));

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Welcome to LiveDub Voice",
      }),
    ).toHaveFocus();
  });

  it("applies and saves the app language from the welcome step", async () => {
    mockBackend();
    renderOnboarding();

    fireEvent.change(screen.getByLabelText("App language"), {
      target: { value: "es" },
    });

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Te damos la bienvenida a LiveDub Voice",
      }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith("save_settings", {
        settings: { ...SETTINGS, uiLanguage: "es" },
      }),
    );
  });

  it("skips the whole setup and remembers it", async () => {
    mockBackend();
    const onDone = renderOnboarding();

    fireEvent.click(screen.getByRole("button", { name: "Skip setup" }));

    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
    expect(invokeMock).toHaveBeenCalledWith("complete_onboarding");
  });

  it("finishes on the last step, with privacy and the guide, and remembers it", async () => {
    mockBackend();
    const onDone = renderOnboarding();

    goTo("Privacy and guide");
    expect(
      screen.getByRole("heading", { level: 1, name: "Before you start" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Audio goes only to OpenAI. No recordings, no usage data. Tell others you are using a translator.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Hear others" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Be heard" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        (_, element) =>
          element?.tagName === "LI" &&
          element.textContent === "On Home, press Start outgoing.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("table", { name: "Where to choose the microphone" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /Discord/ })).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Start using LiveDub Voice" }),
    );

    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
    expect(invokeMock).toHaveBeenCalledWith("complete_onboarding");
  });

  it("still leaves the setup when it cannot be remembered", async () => {
    mockBackend();
    invokeMock.mockImplementation((command) =>
      command === "complete_onboarding"
        ? // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
          Promise.reject({ code: "io", message: "denied" })
        : new Promise(() => {}),
    );
    const onDone = renderOnboarding();

    fireEvent.click(screen.getByRole("button", { name: "Skip setup" }));

    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
  });

  describe("API key step", () => {
    function enterKey() {
      goTo("OpenAI API key");
      fireEvent.change(screen.getByLabelText("API key"), {
        target: { value: FAKE_KEY },
      });
      fireEvent.click(
        screen.getByRole("button", { name: "Save and validate" }),
      );
    }

    it("says what one side costs and links to OpenAI", async () => {
      mockBackend();
      renderOnboarding();
      goTo("OpenAI API key");

      // From PRICE_PER_MINUTE_USD: $0.034 × 60 ≈ $2 per hour for one side.
      expect(
        screen.getByText(
          "OpenAI does the translation and bills you directly: about $2 per hour for each side you turn on.",
        ),
      ).toBeInTheDocument();
      expect(await screen.findByText("Not set")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Open OpenAI" }));
      expect(openUrlMock).toHaveBeenCalledWith(
        "https://platform.openai.com/api-keys",
      );
      fireEvent.click(screen.getByRole("button", { name: "Set a limit" }));
      expect(openUrlMock).toHaveBeenCalledWith(
        "https://platform.openai.com/settings/organization/limits",
      );
    });

    it("reports a browser that does not open", async () => {
      mockBackend();
      openUrlMock.mockRejectedValueOnce(new Error("no browser"));
      renderOnboarding();
      goTo("OpenAI API key");

      fireEvent.click(screen.getByRole("button", { name: "Open OpenAI" }));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Could not open the browser",
      );
    });

    it("saves and validates a key OpenAI accepts", async () => {
      mockBackend({ validation: { kind: "valid" } });
      renderOnboarding();

      enterKey();

      expect(
        await screen.findByText(/OpenAI accepted the key/),
      ).toBeInTheDocument();
      expect(invokeMock).toHaveBeenCalledWith("save_api_key", {
        key: FAKE_KEY,
      });
      expect(screen.getByText("Valid")).toBeInTheDocument();
      expect(screen.getByText("sk-…abcd")).toBeInTheDocument();
    });

    it("reports a key OpenAI rejects", async () => {
      mockBackend({ validation: { kind: "invalidKey" } });
      renderOnboarding();

      enterKey();

      expect(await screen.findByRole("alert")).toHaveTextContent(
        /OpenAI rejected this key/,
      );
      expect(screen.getByText("Invalid")).toBeInTheDocument();
    });
  });

  describe("headphones step", () => {
    it("saves the headphones chosen as the incoming output", async () => {
      mockBackend({ devices: [MIC, SPEAKERS, HEADPHONES, CABLE] });
      renderOnboarding();

      goTo("Headphones");

      expect(
        screen.getByText(
          "With speakers, others hear an echo of the translation.",
        ),
      ).toBeInTheDocument();
      await screen.findByRole("option", {
        name: "Headphones (WH-1000XM4 Stereo)",
      });
      const select = screen.getByLabelText("Your headphones");
      expect(select).toHaveValue("");

      fireEvent.change(select, { target: { value: "headphones" } });

      await waitFor(() =>
        expect(invokeMock).toHaveBeenCalledWith("save_settings", {
          settings: {
            ...SETTINGS,
            incoming: { ...SETTINGS.incoming, outputDeviceId: "headphones" },
          },
        }),
      );
      expect(select).toHaveValue("headphones");
    });

    it("shows the headphones already chosen", async () => {
      mockBackend({
        settings: {
          ...SETTINGS,
          incoming: { ...SETTINGS.incoming, outputDeviceId: "headphones" },
        },
        devices: [SPEAKERS, HEADPHONES],
      });
      renderOnboarding();

      goTo("Headphones");

      await waitFor(() =>
        expect(screen.getByLabelText("Your headphones")).toHaveValue(
          "headphones",
        ),
      );
    });

    it("reports devices it cannot list", async () => {
      invokeMock.mockImplementation((command) =>
        command === "list_audio_devices"
          ? // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
            Promise.reject({ code: "audio", message: "no devices" })
          : Promise.resolve(SETTINGS),
      );
      renderOnboarding();

      goTo("Headphones");

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Could not list your audio devices",
      );
    });
  });

  describe("virtual microphone step", () => {
    it("chooses a cable, says it is ready and names the microphone to pick", async () => {
      mockBackend({ devices: [MIC, CABLE_MIC, SPEAKERS, CABLE] });
      renderOnboarding();

      goTo("Virtual mic");

      expect(await screen.findByText("Ready")).toBeInTheDocument();
      expect(
        paragraph(
          "In Discord, Meet or your game, choose CABLE Output as your microphone.",
        ),
      ).toBeInTheDocument();
      expect(invokeMock).toHaveBeenCalledWith("save_settings", {
        settings: {
          ...SETTINGS,
          outgoing: { ...SETTINGS.outgoing, outputDeviceId: "cable" },
        },
      });
    });

    it("keeps a cable that is already chosen without saving", async () => {
      mockBackend({
        settings: {
          ...SETTINGS,
          outgoing: { ...SETTINGS.outgoing, outputDeviceId: "cable" },
        },
        devices: [MIC, SPEAKERS, CABLE],
      });
      renderOnboarding();

      goTo("Virtual mic");

      expect(await screen.findByText("Ready")).toBeInTheDocument();
      expect(invokeMock).not.toHaveBeenCalledWith(
        "save_settings",
        expect.anything(),
      );
    });

    it("explains how to install VB-CABLE when there is no cable", async () => {
      mockBackend({
        devices: [
          [MIC, SPEAKERS],
          [MIC, SPEAKERS, CABLE],
        ],
      });
      renderOnboarding();

      goTo("Virtual mic");

      expect(await screen.findByText("Not installed")).toBeInTheDocument();
      expect(
        screen.getByText("Download VB-CABLE and unzip it."),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Only want to hear others? Skip this step."),
      ).toBeInTheDocument();
      expect(invokeMock).not.toHaveBeenCalledWith(
        "save_settings",
        expect.anything(),
      );

      fireEvent.click(screen.getByRole("button", { name: "Get VB-CABLE" }));
      expect(openUrlMock).toHaveBeenCalledWith("https://vb-audio.com/Cable/");

      // Installed meanwhile: looking again finds it.
      fireEvent.click(screen.getByRole("button", { name: "Check again" }));
      expect(await screen.findByText("Ready")).toBeInTheDocument();
    });

    it("can be skipped without a cable", async () => {
      mockBackend();
      renderOnboarding();
      goTo("Virtual mic");
      await screen.findByText("Not installed");

      next();

      expect(
        screen.getByRole("heading", { level: 1, name: "Before you start" }),
      ).toBeInTheDocument();
    });
  });

  it("tells existing users only about privacy and the guide (light setup)", async () => {
    mockBackend();
    const onDone = renderOnboarding("light");

    expect(
      screen.getByRole("heading", { level: 1, name: "Before you start" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Your setup is already done/)).toBeInTheDocument();
    expect(
      within(stepper())
        .getAllByRole("button")
        .map((step) => step.textContent),
    ).toEqual(["1Privacy and guide"]);
    expect(screen.getByText(/Audio goes only to OpenAI/)).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /Discord/ })).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Start using LiveDub Voice" }),
    );

    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
    expect(invokeMock).toHaveBeenCalledWith("complete_onboarding");
  });
});
