/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Event images (2 MB maximum) are uploaded through a form.
    serverActions: { bodySizeLimit: '3mb' },
  },
};

export default nextConfig;
