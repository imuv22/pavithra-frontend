module.exports = function override(config) {
  config.ignoreWarnings = [
    ...(config.ignoreWarnings || []),
    {
      module: /react-zoom-pan-pinch/,
      message: /Failed to parse source map/,
    },
  ];

  return config;
};
