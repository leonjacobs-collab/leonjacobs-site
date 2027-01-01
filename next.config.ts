import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  pageExtensions: ["ts", "tsx", "mdx"],
  devIndicators: false,
  // Each section used to have its own feed. 301 so feed readers update the address.
  async redirects() {
    return [{ source: "/:section/feed.xml", destination: "/feed.xml", statusCode: 301 }];
  },
};

export default nextConfig;
