import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  async rewrites() {
    return [
      {
        source: "/api/analyze",
        destination: "http://127.0.0.1:8080/api/analyze",
      },
    ];
  },
};

export default nextConfig;
