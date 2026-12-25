import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async rewrites() {
    const pyAgentUrl = process.env.PYTHON_AGENT_URL;
    if (!pyAgentUrl) return [];
    return [
      {
        source: '/api/py/:path*',
        destination: `${pyAgentUrl}/:path*`,
      },
    ];
  },
};

export default nextConfig;
