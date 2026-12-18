/**
 * Vitest unit test runner configuration.
 * Executes pure domain logic tests in Node without requiring a DOM.
 */
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
