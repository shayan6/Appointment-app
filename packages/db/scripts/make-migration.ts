import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const name = process.argv[2];
if (!name || !/^[a-z0-9_]+$/.test(name)) {
  console.error('Usage: npm run db:make -- <snake_case_name>');
  process.exit(1);
}

const d = new Date();
const pad = (n: number) => String(n).padStart(2, '0');
const stamp = `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}`;
const id = `${stamp}_${name}`;

const dir = new URL('../src/migrations/', import.meta.url);
const file = fileURLToPath(new URL(`${id}.ts`, dir));
const indexFile = fileURLToPath(new URL('index.ts', dir));
if (existsSync(file)) throw new Error(`${file} already exists`);

writeFileSync(
  file,
  `import type { Knex } from 'knex';

export async function up(_knex: Knex): Promise<void> {
  // await _knex.schema.createTable('...', (t) => { ... });
}

export async function down(_knex: Knex): Promise<void> {
  // await _knex.schema.dropTable('...');
}
`,
);

const index = readFileSync(indexFile, 'utf8')
  .replace(
    /\/\/ @imports-end/,
    `import * as m${id} from './${id}.js';\n// @imports-end`,
  )
  .replace(
    /( *)\/\/ @migrations-end/,
    `$1'${id}': m${id},\n$1// @migrations-end`,
  );
writeFileSync(indexFile, index);
console.log(`Created src/migrations/${id}.ts and registered it.`);
