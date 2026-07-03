import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Unit tests only; e2e/ is Playwright and must be excluded.
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    exclude: ['e2e/**', 'node_modules/**'],
    environment: 'node',
    passWithNoTests: true,
  },
});
