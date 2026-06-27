/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config) => {
    // Redirect bare monaco-editor imports to the React wrapper
    config.resolve.alias['monaco-editor'] = require.resolve('@monaco-editor/react')
    return config
  },
}

module.exports = nextConfig
