import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Pages read live data from our own REST API on every request, so nothing is prerendered from a cache.
  sassOptions: {
    quietDeps: true,
    // Bootstrap 5.3 still uses @import and global Sass functions; silence those warnings from its sources.
    silenceDeprecations: ["import", "global-builtin", "color-functions", "legacy-js-api", "if-function"],
  },
  images: { formats: ["image/avif", "image/webp"] },
  // The catalogue page moved from /shop to /medicine; old links and bookmarks keep working (query string is kept).
  async redirects() {
    return [{ source: "/shop", destination: "/medicine", permanent: true }];
  },
};

export default nextConfig;
