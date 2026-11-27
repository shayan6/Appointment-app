/**
 * Client onboarding from the terminal (until the admin screen, phase D5).
 *
 *   npm run admin -- create-business --name "City Clinic" --slug city-clinic \
 *       --owner-email owner@cityclinic.pk --owner-name "Dr. Sana" [--timezone Asia/Karachi]
 *   npm run admin -- reset-password --email owner@cityclinic.pk
 *
 * Both print a temporary password to give the owner. It's shown once and never stored.
 */
import { parseArgs } from 'node:util';
import { ZodError } from 'zod';
import { env } from '../env.js';
import { createDb } from '../db/knex.js';
import {
  DEFAULT_TIMEZONE,
  createBusinessWithOwner,
  resetPassword,
} from '../modules/businesses/businesses.service.js';
import { AppError } from '../utils/errors.js';

const USAGE = `Usage:
  npm run admin -- create-business --name "City Clinic" --slug city-clinic \\
      --owner-email owner@cityclinic.pk --owner-name "Dr. Sana" [--timezone ${DEFAULT_TIMEZONE}]
  npm run admin -- reset-password --email owner@cityclinic.pk`;

const db = createDb(env.DATABASE_URL);

try {
  await run(process.argv.slice(2));
} catch (err) {
  if (err instanceof AppError) console.error(`Error: ${err.message}`);
  else if (err instanceof ZodError) {
    for (const issue of err.issues)
      console.error(`Error: ${issue.path.join('.')}: ${issue.message}`);
  } else console.error(err);
  process.exitCode = 1;
} finally {
  await db.destroy();
}

async function run(args: string[]): Promise<void> {
  const [command, ...rest] = args;
  const { values } = parseArgs({
    args: rest,
    options: {
      name: { type: 'string' },
      slug: { type: 'string' },
      'owner-email': { type: 'string' },
      'owner-name': { type: 'string' },
      timezone: { type: 'string' },
      email: { type: 'string' },
    },
  });

  if (command === 'create-business' && values.name && values.slug && values['owner-email']) {
    const result = await createBusinessWithOwner(db, {
      name: values.name,
      slug: values.slug,
      ownerEmail: values['owner-email'],
      ownerName: values['owner-name'] ?? 'Owner',
      timezone: values.timezone,
    });
    console.log(`Created ${values.name}`);
    console.log(`  Booking link:        /b/${result.slug}`);
    console.log(`  Owner login:         ${result.ownerEmail}`);
    console.log(`  Temporary password:  ${result.temporaryPassword}`);
    console.log(
      'All features are on. Switch any off with: npm run features -- off <slug> <feature>',
    );
    return;
  }

  if (command === 'reset-password' && values.email) {
    const { temporaryPassword } = await resetPassword(db, { email: values.email });
    console.log(`New temporary password for ${values.email}: ${temporaryPassword}`);
    console.log('They have been logged out everywhere.');
    return;
  }

  console.log(USAGE);
  process.exitCode = command ? 1 : 0;
}
