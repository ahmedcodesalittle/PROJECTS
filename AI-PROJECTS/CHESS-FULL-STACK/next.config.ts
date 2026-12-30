import type { NextConfig } from 'next';

const config: NextConfig = {
  reactCompiler: false,
  poweredByHeader: false,
  // The browser tests build their own copy, joined to a stand-in database, and leave yours alone.
  distDir: process.env.SIDELINE_BUILD ?? '.next',
};

export default config;
