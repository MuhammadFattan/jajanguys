/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: false,
  images: { unoptimized: true },
  allowedDevOrigins: ['**.manuspre.computer', '**.manus.computer'],
};

export default nextConfig;