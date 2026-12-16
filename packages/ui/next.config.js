/** @type {import('next').NextConfig} */
const backendUrl = (
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  ''
).replace(/\/$/, '');

const nextConfig = {
  reactStrictMode: true,
  // Keep production artifacts minified and free of source maps. Next's defaults
  // already do this; pinning them prevents a future config change from
  // publishing readable source or the framework version header.
  swcMinify: true,
  productionBrowserSourceMaps: false,
  poweredByHeader: false,
  compiler: {
    // Drop debug logs from browser bundles; keep error/warn for diagnostics.
    removeConsole:
      process.env.NODE_ENV === 'production'
        ? { exclude: ['error', 'warn'] }
        : false,
  },
  images: {
    domains: ['localhost', 'localconnect-uploads.s3.amazonaws.com'],
  },
  async rewrites() {
    if (!backendUrl) return [];
    return [
      {
        source: '/api/:path*',
        destination: `${backendUrl}/api/:path*`,
      },
      {
        source: '/uploads/:path*',
        destination: `${backendUrl}/uploads/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
