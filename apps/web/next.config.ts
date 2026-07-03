import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Bundle the workspace packages (they ship TS source, not built dist).
  transpilePackages: ['@overlord/core', '@overlord/db', '@overlord/integrations'],
  // Standalone output for a lean production container image.
  output: 'standalone',
  outputFileTracingRoot: new URL('../../', import.meta.url).pathname,
  serverExternalPackages: ['postgres', '@temporalio/client'],
};

export default nextConfig;
