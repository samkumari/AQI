/** @type {import('next').NextConfig} */
const backendApiUrl = (
  process.env.BACKEND_API_URL ||
  (process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:5000' : '')
).replace(/\/+$/, '')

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
    if (!backendApiUrl) {
      return []
    }

    return [
      {
        source: '/api/locations',
        destination: `${backendApiUrl}/api/locations`,
      },
      {
        source: '/api/geocode/:path*',
        destination: `${backendApiUrl}/api/geocode/:path*`,
      },
      {
        source: '/api/realtime/:path*',
        destination: `${backendApiUrl}/api/realtime/:path*`,
      },
      {
        source: '/api/model-performance',
        destination: `${backendApiUrl}/api/model-performance`,
      },
    ]
  },
}

export default nextConfig
