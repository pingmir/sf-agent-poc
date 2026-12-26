import { beforeEach, describe, expect, it } from "vitest";
import { useWorkspaceStore } from "./useWorkspaceStore";

const frame = (object: Record<string, string>) => ({ type: "partial", object }) as never;

describe("focus on click", () => {
  beforeEach(() => useWorkspaceStore.setState({ ...useWorkspaceStore.getInitialState() }));

  it("a new run drops the previous answer so old and new text never mix", () => {
    const s = () => useWorkspaceStore.getState();
    const oldHeadline = s().entities[s().activeEntityKey].nbsHeadline;
    expect(oldHeadline).toBeTruthy();
    s().beginReasoning();
    expect(s().nbsFresh).toBe(false);
    expect(s().touched).toEqual(["nbs", "order"]);
    s().applyFrame(frame({ nbsHeadline: "New headline" }));
    const e = s().entities[s().activeEntityKey];
    expect(e.nbsHeadline).toBe("New headline");
    expect(e.nbsRationale).toBe("");
    expect(e.emailDesc).toBe("");
    expect(s().nbsFresh).toBe(true);
  });

  it("clicks mark which panels changed", () => {
    const s = () => useWorkspaceStore.getState();
    s().toggleTask(0);
    expect(s().touched).toEqual(["plan"]);
    s().selectEntity("acme");
    expect(s().touched).toEqual(["nbs", "order", "related"]);
  });

  it("running a playbook clears pinned records from the previous context", () => {
    const s = () => useWorkspaceStore.getState();
    useWorkspaceStore.setState({ pinnedRecordIds: ["006gK00001ACME01AA"] });
    s().runPlaybook("sales", 1);
    expect(s().pinnedRecordIds).toEqual([]);
  });
});
