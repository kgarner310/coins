import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Coin photos come in as multipart uploads to route handlers; no special
  // body-size config needed in the App Router. Keep this file as the single
  // place to add headers/rewrites later.
};

export default nextConfig;
