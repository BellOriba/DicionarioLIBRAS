import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@libras/avatar-engine", "@libras/phonology-schema"],
};

export default nextConfig;
