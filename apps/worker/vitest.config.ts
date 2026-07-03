import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Pure-logic tests only; activities that hit the DB are covered by
    // integration tests that run against the CI Postgres service.
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
