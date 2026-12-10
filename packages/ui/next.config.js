/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: ['localhost', 'localconnect-uploads.s3.amazonaws.com'],
  },
};

module.exports = nextConfig;
