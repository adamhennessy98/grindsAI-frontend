import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSubscriptionAccess } from "./subscription";

function profile(data: Record<string, unknown> | null, error: unknown = null) {
  const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data, error }) };
  return { from: () => query } as unknown as SupabaseClient;
}

describe("study access", () => {
  beforeEach(() => {
    vi.stubEnv("BILLING_ENFORCEMENT", undefined);
    vi.stubEnv("CHAT_REQUIRES_SUBSCRIPTION", undefined);
    vi.stubEnv("BILLING_PRIVILEGED_EMAILS", "");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("requires a plan by default, including for accounts without profiles", async () => {
    expect(await getSubscriptionAccess(profile(null), "student")).toMatchObject({ ok: false, status: 402 });
  });
  it("does not grant access when the subscription lookup fails", async () => {
    expect(await getSubscriptionAccess(profile(null, { message: "offline" }), "student")).toMatchObject({ ok: false, status: 500 });
  });
  it("admits active subscribers and explicitly granted trials", async () => {
    expect(await getSubscriptionAccess(profile({ subscription_status: "active" }), "student")).toMatchObject({ ok: true, source: "subscription" });
    const trial_ends_at = new Date(Date.now() + 86400000).toISOString();
    expect(await getSubscriptionAccess(profile({ trial_ends_at }), "student")).toMatchObject({ ok: true, source: "free-trial" });
  });
  it("keeps configured staff access separate from student subscriptions", async () => {
    vi.stubEnv("BILLING_PRIVILEGED_EMAILS", "staff@example.test");
    expect(await getSubscriptionAccess(profile(null), "staff", "staff@example.test")).toMatchObject({ ok: true, source: "developer" });
  });
});
