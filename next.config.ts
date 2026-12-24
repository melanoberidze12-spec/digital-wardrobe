import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Former addresses of the trip planner, kept working for bookmarks.
  async redirects() {
    return [
      { source: "/trip", destination: "/trips/new", permanent: true },
      { source: "/plan", destination: "/trips/new", permanent: true },
    ];
  },
  /* config options here */
    agentRules: false,            
  experimental: {
    agentUpgrade: false, 
    serverActions: {
      bodySizeLimit: "10mb",
    }     
  },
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
