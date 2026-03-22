/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      // Proxy only routes that Flask handles exclusively (not ones with Next.js API routes)
      // Next.js API routes take local priority; only pass through unknown/flask-only endpoints
      {
        source: '/api/flask/:path*',
        destination: 'http://localhost:5000/api/:path*',
      },
    ]
  },
}

export default nextConfig
