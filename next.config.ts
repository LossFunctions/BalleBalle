import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Serve the showroom as one document. Stripe callbacks, API and
  // admin stay on the App Router with their existing server-side checks.
  outputFileTracingIncludes: { "/api/inquiries": ["./public/studio/storefront.js"] },
  async rewrites() {
    return {
      beforeFiles: [{ source: "/", destination: "/studio/index.html" }],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    return [
      { source: "/checkout", destination: "/?view=inquiry", permanent: false },
      { source: "/gallery", destination: "/?view=gallery", permanent: false },
      { source: "/get-started", destination: "/?view=browse", permanent: false },
      { source: "/availability", destination: "/?view=setup", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/studio/:file*",
        headers: [
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
        ],
      },
      {
        source: "/studio/:file([a-f0-9]{14}).:extension(webp|mp4)",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
