const { join } = require('path');

/**
 * Puppeteer configuration for production deployment
 * Ensures Chrome is cached in a persistent location
 */
module.exports = {
  // Store browser cache in node_modules to persist between build and runtime
  cacheDirectory: join(__dirname, 'node_modules', '.cache', 'puppeteer'),
};
