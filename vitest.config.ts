import { defineConfig } from 'vitest/config';

// Separate from vite.config.ts so tests don't start the log-tailing dev plugin.
export default defineConfig({ test: { include: ['src/**/*.test.ts', 'server/**/*.test.ts'] } });
