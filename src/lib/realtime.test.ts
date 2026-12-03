import { describe, expect, it } from "vitest";
import { DASHBOARD_REALTIME, NOTIFICATIONS_REALTIME, planRealtimeSpec } from "@/lib/realtime";

describe("realtime channel specs", () => {
  it("keeps plan refreshes limited to data used by the plan page", () => {
    const tables = planRealtimeSpec("plan-id").map((channel) => channel.table);

    expect(tables).not.toContain("notifications");
    expect(tables).toContain("plan_members");
  });

  it("continues refreshing notifications on their own subscribed views", () => {
    expect(DASHBOARD_REALTIME.map((channel) => channel.table)).toContain("notifications");
    expect(NOTIFICATIONS_REALTIME.map((channel) => channel.table)).toEqual(["notifications"]);
  });
});
