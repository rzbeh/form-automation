import type { NextConfig } from "next";

const pagesExport = process.env.BUILD_GITHUB_PAGES === "1";
const basePath = pagesExport ? "/form-automation" : "";

const nextConfig: NextConfig = {
  basePath,
  ...(pagesExport && { output: "export", trailingSlash: true, images: { unoptimized: true } }),
  env: {
    NEXT_PUBLIC_PAGES_EXPORT: pagesExport ? "1" : "0",
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
  devIndicators: false,
  allowedDevOrigins: ["127.0.0.1"],
  cacheComponents: !pagesExport,
  partialPrefetching: !pagesExport,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
