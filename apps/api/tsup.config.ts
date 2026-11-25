import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node22',
  platform: 'node',
  sourcemap: true,
  clean: true,
  // @appt/shared ships TypeScript source, so bundle it into the build.
  noExternal: ['@appt/shared'],
});
