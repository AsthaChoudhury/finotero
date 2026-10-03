import { defineConfig } from 'vitest/config';

// Unit tests for the pure logic in src/lib (no DOM). Pinned to the business
// time zone (app.business-zone on the backend): date bugs only show up east
// or west of UTC, and every real user is in India.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    env: { TZ: 'Asia/Kolkata' },
  },
});
