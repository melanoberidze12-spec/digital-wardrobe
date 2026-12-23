import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
