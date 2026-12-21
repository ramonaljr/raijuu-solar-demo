import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: "/solar-demo",
  images: {
    unoptimized: true,
  },
  redirects: async () => [
    {
      source: "/",
      destination: "/solar-demo",
      basePath: false,
      permanent: false,
    },
  ],
};

export default nextConfig;
