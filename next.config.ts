import type { NextConfig } from "next";
import { networkInterfaces } from "node:os";

const isDevelopment = process.env.NODE_ENV === "development";
const localNetworkHosts = isDevelopment
  ? Object.values(networkInterfaces()).flatMap((addresses) => addresses ?? [])
      .filter((address) => address.family === "IPv4" && !address.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(address.address))
      .map((address) => address.address)
  : [];
const supabaseOrigin = (() => {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : "";
  } catch {
    return "";
  }
})();
const analyticsOrigins = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID
  ? " https://www.googletagmanager.com https://www.google-analytics.com"
  : "";
const archiveAssetOrigin = process.env.PAST_PAPER_ASSET_BASE_URL
  ? new URL(process.env.PAST_PAPER_ASSET_BASE_URL).origin
  : "";
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""}${analyticsOrigins}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob:${supabaseOrigin ? ` ${supabaseOrigin}` : ""}${archiveAssetOrigin ? ` ${archiveAssetOrigin}` : ""}${analyticsOrigins}`,
  "font-src 'self' data:",
  `connect-src 'self'${supabaseOrigin ? ` ${supabaseOrigin}` : ""}${analyticsOrigins}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  ...(isDevelopment ? { allowedDevOrigins: localNetworkHosts } : {}),
  distDir: process.env.NEXT_DIST_DIR || ".next",
  outputFileTracingIncludes: {
    "/api/*archive": ["./docs/processed/*/output_question_chunks/**/*.md"],
  },
  ...(process.env.PAST_PAPER_ASSET_BASE_URL || process.env.PAST_PAPER_ASSET_BUCKET ? {
    outputFileTracingExcludes: { "/api/*archive": ["./docs/processed/*/image_assets/**/*"] },
  } : {}),
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=()" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
          ...(isDevelopment ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
        ],
      },
    ];
  },
};

export default nextConfig;
