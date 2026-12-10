import type { Metadata } from "next";
import { LandingNav } from "@/components/landing/nav";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Features } from "@/components/landing/features";
import { PricingTeaser } from "@/components/landing/pricing-teaser";
import { SocialProof } from "@/components/landing/social-proof";
import { StudySystemDetail } from "@/components/landing/study-system-detail";
import { Footer } from "@/components/landing/footer";
import { FAQ } from "@/components/pricing/faq";
import { Subjects } from "@/components/landing/subjects";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Personalised Leaving Cert tutor",
  description: "Subject-aware Leaving Cert tutoring, Topic Checks, unlimited exam questions and progress support that gets more personal as you study.",
  alternates: { canonical: "/" },
};

export default function LandingPage() {
  return (
    <div className="min-h-full bg-[#f4f8f6]">
      <LandingNav />
      <main>
        <Hero />
        <HowItWorks />
        <Features />
        <Subjects />
        <PricingTeaser />
        <SocialProof />
        <StudySystemDetail />
        <div className="bg-[#f4f8f6] px-6 pb-20"><div className="mx-auto flex max-w-[1140px] justify-center"><FAQ id="faq" /></div></div>
        <section aria-labelledby="signup-heading" className="border-t border-cyan-100 bg-[#eef4f2]">
          <div className="mx-auto flex max-w-[1140px] flex-wrap items-center justify-between gap-5 px-6 py-10">
            <div>
              <h2 id="signup-heading" className="font-heading text-2xl font-semibold text-gray-950">Ready to study your subjects?</h2>
              <p className="mt-1 text-sm text-gray-700">Create your account and choose your subjects. An active plan unlocks the study tools.</p>
            </div>
            <Link href="/signup" className="inline-flex min-h-12 items-center rounded-lg bg-cyan-700 px-5 font-semibold text-white hover:bg-cyan-800">Create an account</Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
