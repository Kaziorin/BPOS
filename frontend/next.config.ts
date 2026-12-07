import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  ...(isProd ? { basePath: "/enterprice-pos" } : {}),
  env: {
    NEXT_PUBLIC_BASE_PATH: isProd ? "/enterprice-pos" : "",
  },
  /*
   * Prompt 42 (UI/UX pass) — the repo carries ~60 pre-existing type errors in
   * legacy TS-era pages (api.delete(…), untyped destructuring). They are type
   * noise only — the app runs — but they block `next build`. Ignore them so
   * the UI can build and deploy; fix the debt page-by-page afterwards.
   */
  typescript: {
    ignoreBuildErrors: false,
  },
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion"],
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "http://127.0.0.1:4000/api/:path*",
      },
      {
        source: "/image_storage/:path*",
        destination: "http://127.0.0.1:4000/image_storage/:path*",
      },
      {
        source: "/uploads/:path*",
        destination: "http://127.0.0.1:4000/uploads/:path*",
      },
    ];
  },
  async redirects() {
    return [
      { source: "/pos", destination: "/retail-pos", permanent: true },
      { source: "/retail/retail-pos", destination: "/retail-pos", permanent: true },
      { source: "/retail/retail-pos/:path*", destination: "/retail-pos/:path*", permanent: true },
      { source: "/omnichannel", destination: "/retail", permanent: true },
      { source: "/omnichannel", has: [{ type: "query", key: "mode", value: "retail" }], destination: "/retail", permanent: true },
    ];
  },
};

export default nextConfig;
