import { act, fireEvent, screen, within } from "@testing-library/react";
import { invoke } from "@tauri-apps/api/core";
import { StrictMode } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { render } from "./test/i18n";
import { useUpdates } from "./useUpdates";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
  Channel: class {
    onmessage = () => {};
  },
}));

const mock = vi.mocked(invoke);
const offer = { version: "1.2.3", notes: "New features", notesEs: "Novedades" };

function Panel({ release = true, setup = false, settings = true }) {
  const { card, dialog } = useUpdates(
    {
      name: "LiveDub Voice",
      profile: release ? "release" : "debug",
      version: "1.0.0",
      fakeTranslator: false,
    },
    setup,
  );
  return (
    <>
      {settings && card}
      {dialog}
    </>
  );
}

beforeEach(() => mock.mockReset());

it("checks once after setup, lets the user postpone and reopen without downloading", async () => {
  mock.mockResolvedValue(offer);
  const view = render(
    <StrictMode>
      <Panel setup />
    </StrictMode>,
    { uiLanguage: "es" },
  );
  expect(mock).not.toHaveBeenCalled();
  view.rerender(
    <StrictMode>
      <Panel />
    </StrictMode>,
  );
  const dialog = await screen.findByRole("dialog");
  expect(dialog).toHaveTextContent("Novedades");
  expect(within(dialog).getByText("Más tarde")).toHaveFocus();
  fireEvent.keyDown(dialog, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByText("Ver novedades"));
  fireEvent.click(screen.getByText("Más tarde"));
  expect(mock).toHaveBeenCalledExactlyOnceWith("check_for_update");
});

it("keeps offline startup quiet and allows a manual retry", async () => {
  mock.mockRejectedValueOnce("check").mockResolvedValueOnce(null);
  const view = render(<Panel settings={false} />);
  await vi.waitFor(() => expect(mock).toHaveBeenCalledOnce());
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
  view.rerender(<Panel />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not check");
  fireEvent.click(screen.getByText("Check for updates"));
  expect(
    await screen.findByText("You have the latest version."),
  ).toBeInTheDocument();
});

it("requires explicit approval and shows installer progress without duplicate downloads", async () => {
  mock
    .mockResolvedValueOnce(offer)
    .mockImplementationOnce(() => new Promise(() => {}));
  render(<Panel release={false} />);
  expect(mock).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Check for updates"));
  const button = await screen.findByText("Update now");
  fireEvent.click(button);
  expect(mock).toHaveBeenLastCalledWith("install_update", {
    version: "1.2.3",
    progress: expect.anything() as unknown,
  });
  const { progress } = mock.mock.calls[1][1] as {
    progress: {
      onmessage: (event: { phase: string; percent?: number }) => void;
    };
  };
  act(() => progress.onmessage({ phase: "downloading", percent: 47 }));
  expect(screen.getByRole("progressbar")).toHaveValue(47);
  fireEvent.keyDown(button, { key: "Escape" });
  fireEvent.click(button);
  expect(mock).toHaveBeenCalledTimes(2);
  act(() => progress.onmessage({ phase: "installing" }));
  expect(screen.getByRole("dialog")).toHaveTextContent(
    "Installing and restarting",
  );
});

it.each([
  ["busy", "Stop translation"],
  ["verify", "Could not verify"],
  ["download", "Download failed"],
  ["install", "Could not start"],
])("allows returning to the app on %s", async (reason, text) => {
  mock.mockResolvedValueOnce(offer).mockRejectedValueOnce(reason);
  render(<Panel />);
  fireEvent.click(await screen.findByText("Update now"));
  expect(await screen.findByRole("alert")).toHaveTextContent(text);
  fireEvent.click(screen.getByText("Later"));
  expect(screen.queryByRole("dialog")).toBeNull();
});
