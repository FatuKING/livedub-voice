import { describe, expect, it } from "vitest";
import { releaseMode } from "./release-plan.mjs";

const push = {
  event: "push",
  ref: "refs/heads/main",
  version: "0.3.0",
  previous: "0.2.0",
  sha: "new",
};

describe("Windows release plan", () => {
  it("publishes version changes on main, including pre-releases", () => {
    expect(releaseMode(push)).toBe("publish");
    expect(releaseMode({ ...push, version: "0.3.0-rc.1" })).toBe("publish");
  });

  it("skips dependency or config edits with an unchanged version", () => {
    expect(releaseMode({ ...push, previous: "0.3.0", tagCommit: "old" })).toBe(
      "skip",
    );
  });

  it.each(["pull_request", "workflow_dispatch"])(
    "keeps %s unsigned",
    (event) => {
      expect(releaseMode({ ...push, event })).toBe("preview");
    },
  );

  it("refuses missing history, unrelated refs and mismatched tags", () => {
    expect(() => releaseMode({ ...push, previous: undefined })).toThrow(
      /previous/,
    );
    for (const ref of ["refs/heads/dev", "refs/tags/v0.2.0"]) {
      expect(() => releaseMode({ ...push, ref })).toThrow(/does not match/);
    }
  });

  it("allows a recovery tag on the exact commit and refuses to retag another one", () => {
    expect(
      releaseMode({ ...push, ref: "refs/tags/v0.3.0", tagCommit: "new" }),
    ).toBe("publish");
    expect(() => releaseMode({ ...push, tagCommit: "old" })).toThrow(
      /already points/,
    );
  });
});
