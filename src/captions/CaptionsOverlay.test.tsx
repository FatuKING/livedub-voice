import { act, fireEvent, screen } from "@testing-library/react";
import { invoke } from "@tauri-apps/api/core";
import { listen, type EventCallback } from "@tauri-apps/api/event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OverlaySettings } from "../lib/api";
import { DEFAULT_OVERLAY, FADE_AFTER_MS, PAUSE_MS } from "../lib/captions";
import { render } from "../test/i18n";
import CaptionsOverlay from "./CaptionsOverlay";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));
vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(),
}));
const startDragging = vi.fn(() => Promise.resolve());
const startResizeDragging = vi.fn(() => Promise.resolve());
vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({ startDragging, startResizeDragging }),
}));

const invokeMock = vi.mocked(invoke);
const listenMock = vi.mocked(listen);
let handlers: Map<string, EventCallback<unknown>>;

function emit(name: string, payload: unknown) {
  const handler = handlers.get(name);
  if (!handler) throw new Error(`nobody listens to ${name}`);
  act(() => handler({ event: name, id: 1, payload }));
}

function transcript(direction: "incoming" | "outgoing", delta: string) {
  emit(`${direction}-transcript`, { delta });
}

async function show(overlay: Partial<OverlaySettings> = {}) {
  render(<CaptionsOverlay initial={{ ...DEFAULT_OVERLAY, ...overlay }} />);
  // Listeners are set up asynchronously.
  await act(async () => {});
}

/** The plate of a direction's caption. */
function plate(direction: "incoming" | "outgoing") {
  const element = document.querySelector(`.ld-captions__line--${direction}`);
  if (!element) throw new Error(`no ${direction} line`);
  return element;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  handlers = new Map();
  invokeMock.mockReset();
  invokeMock.mockResolvedValue(DEFAULT_OVERLAY);
  listenMock.mockImplementation((name, handler) => {
    handlers.set(name, handler);
    return Promise.resolve(() => handlers.delete(name));
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("CaptionsOverlay", () => {
  it("shows incoming captions as they arrive, and only incoming by default", async () => {
    await show();

    transcript("incoming", "Hola");
    transcript("incoming", " a todos");

    expect(screen.queryByText("Hola")).toBeNull();
    act(() => {
      vi.advanceTimersByTime(PAUSE_MS);
    });
    expect(screen.getByText("Hola a todos")).toBeInTheDocument();
    expect(plate("incoming")).not.toHaveClass("ld-captions__line--hidden");
    expect(handlers.has("outgoing-transcript")).toBe(false);
    expect(document.querySelector(".ld-captions__line--outgoing")).toBeNull();
  });

  it("fades a caption out after a few seconds without new text", async () => {
    await show();
    transcript("incoming", "Buenas tardes.");

    act(() => {
      vi.advanceTimersByTime(FADE_AFTER_MS - 100);
    });
    expect(plate("incoming")).not.toHaveClass("ld-captions__line--hidden");

    transcript("incoming", "¿Cómo están?");
    act(() => {
      vi.advanceTimersByTime(FADE_AFTER_MS - 100);
    });
    expect(plate("incoming")).not.toHaveClass("ld-captions__line--hidden");

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(plate("incoming")).toHaveClass("ld-captions__line--hidden");
    // No timer is left while nothing is shown.
    expect(vi.getTimerCount()).toBe(0);
  });

  it("shows both directions with their labels when asked", async () => {
    await show({ directions: "both" });

    transcript("incoming", "Hi there");
    transcript("outgoing", "Thanks!");

    expect(screen.getByText("Others")).toBeInTheDocument();
    expect(screen.getByText("You")).toBeInTheDocument();
    expect(screen.getByText("Thanks!")).toBeInTheDocument();
    expect(plate("outgoing")).not.toHaveClass("ld-captions__line--hidden");
  });

  it("follows settings changed elsewhere", async () => {
    await show();
    emit("overlay-settings", {
      ...DEFAULT_OVERLAY,
      directions: "outgoing",
      fontSize: 40,
    });
    await act(async () => {});

    expect(handlers.has("outgoing-transcript")).toBe(true);
    const root = document.querySelector<HTMLElement>(".ld-captions");
    expect(root?.style.getPropertyValue("--captions-font-size")).toBe("40px");
  });

  it("clears the old text when a new session connects", async () => {
    await show();
    transcript("incoming", "Old session.");
    emit("incoming-status", { state: "connecting", error: null });

    expect(screen.queryByText("Old session.")).toBeNull();
  });

  it("unlocked, shows an example, can be moved and resized, and locks again", async () => {
    await show({ locked: false });

    expect(
      screen.getByText("What others say shows up here, translated."),
    ).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByText("Drag to move"));
    expect(startDragging).toHaveBeenCalled();
    fireEvent.mouseDown(screen.getByTitle("Drag to resize"));
    expect(startResizeDragging).toHaveBeenCalledWith("SouthEast");

    fireEvent.click(screen.getByRole("button", { name: "Lock" }));
    expect(invokeMock).toHaveBeenCalledWith("set_overlay", {
      patch: { locked: true },
    });
  });

  it("locked, shows no frame and nothing until captions arrive", async () => {
    await show();
    expect(screen.queryByRole("button", { name: "Lock" })).toBeNull();
    expect(plate("incoming")).toHaveClass("ld-captions__line--hidden");
    startDragging.mockClear();
    fireEvent.mouseDown(plate("incoming"));
    expect(startDragging).not.toHaveBeenCalled();
  });

  it("follows the app language when the panel saves it", async () => {
    await show({ locked: false });
    emit("settings-saved", { uiLanguage: "es" });

    expect(screen.getByText("Arrastrar para mover")).toBeInTheDocument();
  });
});
