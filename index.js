// Fallback Electron entry point
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('./electron-main.cjs');
