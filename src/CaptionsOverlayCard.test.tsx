import { act, fireEvent, screen } from "@testing-library/react";
import { invoke } from "@tauri-apps/api/core";
import { listen, type EventCallback } from "@tauri-apps/api/event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CaptionsOverlayCard from "./CaptionsOverlayCard";
import type { OverlayPatch, OverlaySettings } from "./lib/api";
import { DEFAULT_OVERLAY } from "./lib/captions";
import { render } from "./test/i18n";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));
vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(),
}));

const invokeMock = vi.mocked(invoke);
const listenMock = vi.mocked(listen);
let handlers: Map<string, EventCallback<unknown>>;
/** What the core holds. */
let core: OverlaySettings;

beforeEach(() => {
  core = { ...DEFAULT_OVERLAY };
  handlers = new Map();
  invokeMock.mockReset();
  invokeMock.mockImplementation((command, args) => {
    if (command === "get_settings") return Promise.resolve({ overlay: core });
    if (command === "set_overlay") {
      core = { ...core, ...(args as { patch: OverlayPatch }).patch };
      return Promise.resolve(core);
    }
    if (command === "reset_overlay_position") {
      core = { ...core, bounds: null };
      return Promise.resolve(core);
    }
    return new Promise(() => {});
  });
  listenMock.mockImplementation((name, handler) => {
    handlers.set(name, handler);
    return Promise.resolve(() => handlers.delete(name));
  });
});

async function renderCard() {
  render(<CaptionsOverlayCard />);
  return screen.findByRole("switch", { name: "Show the captions overlay" });
}

function setOverlayCalls() {
  return invokeMock.mock.calls.filter(([command]) => command === "set_overlay");
}

describe("CaptionsOverlayCard", () => {
  it("turns the overlay on at once, and says it cannot show over exclusive fullscreen", async () => {
    const toggle = await renderCard();
    expect(toggle).not.toBeChecked();
    expect(
      screen.getByText(/cannot show over a game in exclusive fullscreen/),
    ).toBeInTheDocument();

    fireEvent.click(toggle);

    expect(toggle).toBeChecked();
    expect(invokeMock).toHaveBeenCalledWith("set_overlay", {
      patch: { enabled: true },
    });
  });

  it("changes the directions, text size and background", async () => {
    await renderCard();

    fireEvent.click(screen.getByRole("radio", { name: "Both" }));
    fireEvent.change(screen.getByRole("slider", { name: "Text size" }), {
      target: { value: "40" },
    });
    fireEvent.change(screen.getByRole("slider", { name: "Background" }), {
      target: { value: "35" },
    });
    await act(async () => {});

    expect(core).toMatchObject({
      directions: "both",
      fontSize: 40,
      backgroundOpacity: 35,
    });
  });

  it("sends a slider dragged quickly as few requests, ending on the last value", async () => {
    await renderCard();
    let release: () => void = () => {};
    invokeMock.mockImplementation((command, args) => {
      if (command !== "set_overlay") return new Promise(() => {});
      core = { ...core, ...(args as { patch: OverlayPatch }).patch };
      const saved = core;
      return new Promise((resolve) => {
        release = () => resolve(saved);
      });
    });
    const slider = screen.getByRole("slider", { name: "Text size" });

    for (const value of ["30", "32", "34", "36"]) {
      fireEvent.change(slider, { target: { value } });
    }
    expect(setOverlayCalls()).toHaveLength(1);
    expect(slider).toHaveValue("36");

    act(() => release());
    await act(async () => {});
    act(() => release());
    await act(async () => {});

    expect(setOverlayCalls()).toHaveLength(2);
    expect(setOverlayCalls()[1][1]).toEqual({ patch: { fontSize: 36 } });
    expect(core.fontSize).toBe(36);
  });

  it("unlocks and locks the overlay, only while it is shown", async () => {
    await renderCard();
    const unlock = screen.getByRole("button", {
      name: "Unlock to move and resize",
    });
    expect(unlock).toBeDisabled();

    fireEvent.click(
      screen.getByRole("switch", { name: "Show the captions overlay" }),
    );
    expect(unlock).toBeEnabled();
    fireEvent.click(unlock);
    // Sent once the first change is through.
    await act(async () => {});
    expect(invokeMock).toHaveBeenCalledWith("set_overlay", {
      patch: { locked: false },
    });
    expect(
      await screen.findByRole("button", { name: "Lock in place" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/drag the corner to resize/)).toBeInTheDocument();
  });

  it("resets the position", async () => {
    core.bounds = {
      x: 10,
      y: 10,
      width: 500,
      height: 100,
      monitor: null,
    };
    await renderCard();
    fireEvent.click(screen.getByRole("button", { name: "Reset position" }));
    await act(async () => {});
    expect(invokeMock).toHaveBeenCalledWith("reset_overlay_position");
    expect(core.bounds).toBeNull();
  });

  it("follows a change made from the tray or a shortcut", async () => {
    const toggle = await renderCard();
    act(() =>
      handlers.get("overlay-settings")?.({
        event: "overlay-settings",
        id: 1,
        payload: { ...core, enabled: true },
      }),
    );
    expect(toggle).toBeChecked();
  });

  it("shows why a change failed and goes back to what the core has", async () => {
    const toggle = await renderCard();
    invokeMock.mockImplementation((command) =>
      command === "set_overlay"
        ? // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
          Promise.reject({ code: "internal", message: "no window" })
        : Promise.resolve({ overlay: core }),
    );

    fireEvent.click(toggle);
    await act(async () => {});

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not change the captions overlay",
    );
    expect(toggle).not.toBeChecked();
  });
});
