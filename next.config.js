/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['tldraw', '@tldraw/sync'],
  webpack: (config, { isServer }) => {
    // Prevent monaco-editor (browser-only) from being bundled on the server
    if (isServer) {
      config.externals = [
        ...(Array.isArray(config.externals) ? config.externals : []),
        'monaco-editor',
      ]
    }
    return config
  },
}

module.exports = nextConfig
