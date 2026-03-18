/** @type {import('next').NextConfig} */
const nextConfig = {
  // In development, proxy /api requests to the backend server
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "http://localhost:5000/api/:path*",
      },
    ];
  },
};

export default nextConfig;
