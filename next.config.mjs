/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true },
  experimental: { cpus: 1 },
  outputFileTracingExcludes: {
    "/*": ["./database/**/*", "./node_modules/xlsx/**/*"]
  }
};

export default nextConfig;
