import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
    resolve: {
        alias: {
            '@fair-money/core': path.resolve(__dirname, '../core/src/index.ts'),
        },
    },
    test: {
        include: ['src/**/*.test.ts'],
        testTimeout: 15000,
    },
});
