import { baseEnv, parseEnv } from '@appt/config';
import { createDb } from '../src/index.js';

const env = parseEnv(baseEnv.pick({ DATABASE_URL: true }));
const command = process.argv[2] ?? 'latest';
const db = createDb({ connectionString: env.DATABASE_URL, pool: { max: 1 } });

try {
  if (command === 'latest') {
    const [batch, applied] = await db.migrate.latest();
    console.log(applied.length ? `Batch ${batch}: ${applied.join(', ')}` : 'Already up to date.');
  } else if (command === 'rollback') {
    const [batch, reverted] = await db.migrate.rollback();
    console.log(reverted.length ? `Rolled back batch ${batch}: ${reverted.join(', ')}` : 'Nothing to roll back.');
  } else if (command === 'status') {
    const [done, pending] = await db.migrate.list();
    console.log('Applied:', done.map((m: { name: string }) => m.name));
    console.log('Pending:', pending);
  } else {
    console.error(`Unknown command "${command}". Use latest | rollback | status.`);
    process.exitCode = 1;
  }
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await db.destroy();
}
