/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['tldraw', '@tldraw/sync'],
  webpack: (config) => {
    config.resolve.alias['monaco-editor'] = require.resolve('@monaco-editor/react')
    return config
  },
}

module.exports = nextConfig
