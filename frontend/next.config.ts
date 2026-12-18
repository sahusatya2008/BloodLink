import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standalone output keeps the Docker image small: copy .next/standalone,
  // .next/static and public into the runtime image.
  output: "standalone",
  reactStrictMode: true,
};

export default nextConfig;
