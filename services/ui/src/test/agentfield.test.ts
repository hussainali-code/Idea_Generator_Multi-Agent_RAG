import { describe, expect, it } from "vitest";
import { nodeFor } from "../components/AgentField";

describe("agent network", () => {
  it("maps trace agent names to the node that lights up", () => {
    expect(nodeFor("risk_scorer")).toBe("scorer");
    expect(nodeFor("facts_extractor")).toBe("scorer");
    expect(nodeFor("search_kb")).toBe("kb");
    expect(nodeFor("critic")).toBe("critic");
    expect(nodeFor("verdict_engine")).toBe("verdict");
    expect(nodeFor("skeptic")).toBe("ideation");
    expect(nodeFor("something_new")).toBe("orchestrator");
  });
});
