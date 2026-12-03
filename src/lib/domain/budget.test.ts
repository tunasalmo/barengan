import { describe, expect, it } from "vitest";
import { redistributeContributionTargets } from "./budget";

describe("redistributeContributionTargets", () => {
  it("preserves existing custom proportions when the budget total changes", () => {
    expect(redistributeContributionTargets(1200, [
      { user_id: "a", target_amount: 200 },
      { user_id: "b", target_amount: 400 },
    ])).toEqual({ a: 400, b: 800 });
  });

  it("splits equally when there are no existing target weights and assigns rounding remainder", () => {
    expect(redistributeContributionTargets(100, [
      { user_id: "a", target_amount: 0 },
      { user_id: "b", target_amount: 0 },
      { user_id: "c", target_amount: 0 },
    ])).toEqual({ a: 33, b: 33, c: 34 });
  });

  it("returns no targets when there are no active members", () => {
    expect(redistributeContributionTargets(100, [])).toEqual({});
  });
});
