import Link from "next/link";
import type { Metadata } from "next";
import { BrandLogo } from "@/components/icons";
import { PricingOptions } from "@/components/landing/pricing-teaser";
import { ManageBillingButton } from "@/components/pricing/manage-billing-button";
import { FAQ } from "@/components/pricing/faq";
import { getSubscriptionAccess } from "@/lib/subscription";
import { createClient } from "@/lib/supabase/server";
import { isStripeBillingConfigured } from "@/lib/stripe-plans";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Choose a flexible GrindsAI plan for one, up to seven, or unlimited Leaving Cert subjects.",
  alternates: { canonical: "/pricing" },
};

const rows = [
  ["", "Private grinds", "GrindsAI"],
  ["Monthly cost", "€40-50 per hour", "From €10"],
  ["Available 24/7", "No", "Yes"],
  ["Curriculum-aligned", "Sometimes", "Always"],
  ["Travels with you", "No", "Yes"],
  ["Cancellable any time", "No", "Yes"],
];

function Comparison() {
  return (
    <section className="mt-16 w-full max-w-[720px]">
      <h2 className="font-heading mb-[18px] text-center text-[18px] font-semibold tracking-[-0.01em]">Side by side</h2>
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white" style={{ boxShadow: "0 1px 2px rgba(17,24,39,0.04), 0 1px 1px rgba(17,24,39,0.03)" }}>
        {rows.map((row, index) => (
          <div key={row[0] || "heading"} className={["grid px-5 py-3.5 text-sm", index < rows.length - 1 ? "border-b border-[#eef0f3]" : "", index === 0 ? "bg-gray-50 font-medium text-gray-500" : "bg-white text-gray-900"].join(" ")} style={{ gridTemplateColumns: "1.4fr 1fr 1fr" }}>
            <div>{row[0]}</div>
            <div className="text-gray-500">{row[1]}</div>
            <div className={index === 0 ? "text-gray-500" : "font-medium text-emerald-700"}>{row[2]}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function isPast(iso: string | null | undefined) {
  return Boolean(iso) && new Date(iso as string).getTime() <= Date.now();
}

function BillingNotice({ required, checkout, billing, active, canManage, trialEndsAt, trialExpired }: { required: boolean; checkout?: string; billing: boolean; active: boolean; canManage: boolean; trialEndsAt: string | null; trialExpired: boolean }) {
  if (!required && !checkout && !billing && !active && !trialEndsAt && !trialExpired) return null;
  const trialDate = trialEndsAt
    ? new Date(trialEndsAt).toLocaleDateString("en-IE", { day: "numeric", month: "long", year: "numeric" })
    : null;
  const message = checkout === "success"
    ? "Thanks. Your subscription is being confirmed. You can continue to your study workspace once it is active."
    : checkout === "cancelled"
      ? "Checkout was cancelled. You can choose a plan whenever you are ready."
      : trialDate
        ? `You're on a free trial until ${trialDate}. No card needed — choose a plan any time before then to keep your access.`
        : trialExpired
          ? "Your free trial has ended. Thanks for trying GrindsAI."
          : required
              ? "Choose a plan to continue using your GrindsAI study workspace."
              : active
                ? "Your GrindsAI subscription is active."
                : "Manage your GrindsAI subscription here.";
  return (
    <section role="status" className="mb-8 w-full max-w-[720px] rounded-xl border border-cyan-200 bg-cyan-50 px-5 py-4 text-center">
      <p className="m-0 text-sm font-medium text-cyan-950">{message}</p>
      {canManage && <div className="mt-3"><ManageBillingButton /></div>}
    </section>
  );
}

export default async function PricingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const required = params.required === "1";
  const checkout = typeof params.checkout === "string" ? params.checkout : undefined;
  const billing = params.billing === "1";

  const supabase = await createClient();
  const { data: { user } } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
  const access = user && supabase ? await getSubscriptionAccess(supabase, user.id, user.email) : null;
  const active = Boolean(access?.ok && access.source === "subscription");
  const checkoutReady = isStripeBillingConfigured();
  const { data: billingProfile } = user && supabase
    ? await supabase.from("profiles").select("subscription_status, stripe_customer_id, trial_ends_at").eq("id", user.id).maybeSingle()
    : { data: null };
  const trialEndsAt = access?.ok && access.source === "free-trial" ? (billingProfile?.trial_ends_at ?? null) : null;
  const trialExpired = Boolean(access && !access.ok && isPast(billingProfile?.trial_ends_at));
  const canManage = Boolean(
    billingProfile?.stripe_customer_id &&
      ["active", "trialing", "past_due"].includes(billingProfile.subscription_status ?? ""),
  );

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="sticky top-0 z-20 border-b border-gray-200 bg-white">
        <div className="mx-auto flex h-16 max-w-[1140px] items-center justify-between px-6">
          <Link href="/" className="inline-flex items-center" aria-label="GrindsAI home"><BrandLogo height={36} /></Link>
          <Link href={user ? access?.ok ? "/chat" : "/account" : "/login?next=/pricing"} className="inline-flex h-11 items-center rounded-lg px-4 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900">
            {user ? access?.ok ? "My subjects" : "My account" : "Sign in"}
          </Link>
        </div>
      </header>

      <main className="flex-1 bg-gray-50 px-6 py-16 pb-20">
        <div className="mx-auto flex max-w-[1140px] flex-col items-center">
          <div className="animate-fade-up max-w-[600px] text-center">
            <div className="mb-3 font-mono text-xs font-semibold uppercase tracking-[0.08em] text-emerald-700">Pricing</div>
            <h1 className="font-heading m-0 text-4xl font-semibold leading-tight">Plans for your subjects</h1>
            <p className="mb-6 mt-3 text-base leading-relaxed text-gray-600">Every plan includes Tutor, Topic Check, Exam Questions and Progress &amp; Results.</p>
          </div>

          <BillingNotice required={required && checkoutReady} checkout={checkout} billing={billing && (checkoutReady || canManage)} active={active} canManage={canManage} trialEndsAt={trialEndsAt} trialExpired={trialExpired} />
          {user && !checkoutReady && !access?.ok && <p role="status" className="max-w-xl rounded-lg border border-cyan-200 bg-cyan-50 px-5 py-4 text-center text-sm text-cyan-950">Your account is ready. Study tools require an active plan, and new subscriptions are not open yet. You can still manage your account.</p>}
          <div className="animate-fade-up-2 mt-10 w-full"><PricingOptions action={!user ? "signup" : checkoutReady && !active ? "checkout" : "unavailable"} /></div>
          <Comparison />
          <FAQ />
        </div>
      </main>
    </div>
  );
}
