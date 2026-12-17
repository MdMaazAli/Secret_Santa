import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Include generated Amplify outputs in SSR route traces when present during build
  outputFileTracingIncludes: {
    '/*': ['./amplify_outputs.json'],
  },
};

export default nextConfig;
