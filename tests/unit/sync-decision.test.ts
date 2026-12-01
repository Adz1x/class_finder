import { describe, expect, it } from "vitest";
import { decideSync } from "../../scripts/lib/sync-decision.mjs";

const clean = { branch: "main\n", status: "", cherry: "", merges: "" };

describe("decideSync", () => {
  it("resets when every local commit is upstream by patch", () => {
    const decision = decideSync({ ...clean, cherry: "- 1111111\n- 2222222\n" });
    expect(decision.reset).toBe(true);
    expect(decision.reason).toMatch(/already in origin\/main/);
  });

  it("resets when there are no local commits at all", () => {
    expect(decideSync(clean).reset).toBe(true);
  });

  it("keeps a checkout holding a commit origin does not have", () => {
    const decision = decideSync({ ...clean, cherry: "- 1111111\n+ 2222222\n" });
    expect(decision.reset).toBe(false);
    expect(decision.reason).toBe("1 local commit(s) are not in origin/main");
  });

  it.each([
    ["a modified file", " M data/meta.json\n"],
    ["a staged file", "M  data/rooms/UTM.json\n"],
    ["an untracked file", "?? notes.txt\n"],
  ])("keeps a working tree with %s", (_label, status) => {
    const decision = decideSync({ ...clean, status });
    expect(decision.reset).toBe(false);
    expect(decision.reason).toMatch(/not clean/);
  });

  it.each(["feat/day-calendar", "HEAD"])("never resets %s", (branch) => {
    const decision = decideSync({ ...clean, branch });
    expect(decision.reset).toBe(false);
    expect(decision.reason).toMatch(/not main/);
  });

  it("keeps local merge commits, which git cherry does not list", () => {
    const decision = decideSync({ ...clean, merges: "3333333\n" });
    expect(decision.reset).toBe(false);
    expect(decision.reason).toMatch(/merge commits/);
  });

  it("reads CRLF output the same way", () => {
    expect(decideSync({ ...clean, branch: "main\r\n", cherry: "- 1111111\r\n" }).reset).toBe(true);
  });
});
