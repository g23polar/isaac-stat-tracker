import { defineConfig } from 'vite';
import { isaacTracker } from './server/plugin';

export default defineConfig({
  plugins: [isaacTracker()],
  server: { port: 5174, open: true },
});
