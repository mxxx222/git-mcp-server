import fs from 'fs';
import path from 'path';

// Copy source file to build directory
const srcPath = './src/index.js';
const buildPath = './build/index.js';

// Ensure build directory exists
const buildDir = path.dirname(buildPath);
if (!fs.existsSync(buildDir)) {
  fs.mkdirSync(buildDir, { recursive: true });
}

// Copy and make executable
fs.copyFileSync(srcPath, buildPath);
fs.chmodSync(buildPath, '755');

console.log('Build completed successfully!');
