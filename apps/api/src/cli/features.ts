/**
 * Switch features on or off per business from the terminal (until the admin screen, phase D5).
 *
 *   npm run features -- list <slug>              a business's features, and where each value comes from
 *   npm run features -- off <slug> <feature>     switch a feature off for that business
 *   npm run features -- on <slug> <feature>      switch it on
 *   npm run features -- reset <slug> <feature>   remove the business's own setting (back to the default: on)
 *
 * Every change is written to feature_audit_log and applies on the API's next request.
 */
import { AppError } from '../utils/errors.js';
import { env } from '../env.js';
import { createDb } from '../db/knex.js';
import { findBusinessBySlug } from '../modules/businesses/businesses.repository.js';
import { createFeatureService } from '../modules/features/features.service.js';

const USAGE = `Usage:
  npm run features -- list <slug>
  npm run features -- off <slug> <feature>
  npm run features -- on <slug> <feature>
  npm run features -- reset <slug> <feature>`;

const changedBy = { via: 'cli' };
const db = createDb(env.DATABASE_URL);
const features = createFeatureService(db, { log: console });

try {
  await run(process.argv.slice(2));
} catch (err) {
  console.error(err instanceof AppError ? `Error: ${err.message}` : err);
  process.exitCode = 1;
} finally {
  await db.destroy();
}

async function run(args: string[]): Promise<void> {
  const [command, slug, featureKey] = args;
  const needsFeature = command === 'on' || command === 'off' || command === 'reset';

  if (!command || !slug || (needsFeature && !featureKey) || !isCommand(command)) {
    console.log(USAGE);
    process.exitCode = command ? 1 : 0;
    return;
  }

  const business = await findBusinessBySlug(db, slug.toLowerCase());
  if (!business) throw new AppError(404, 'NOT_FOUND', `No business with slug "${slug}"`);

  if (command === 'on' || command === 'off') {
    await features.setFeature({
      businessId: business.id,
      featureKey: featureKey ?? '',
      enabled: command === 'on',
      changedBy,
    });
    console.log(`${featureKey} is now ${command} for ${slug}`);
  } else if (command === 'reset') {
    await features.resetFeature({
      businessId: business.id,
      featureKey: featureKey ?? '',
      changedBy,
    });
    console.log(`${featureKey} is back to its default for ${slug}`);
  }

  const decisions = await features.getFeatureDecisions(business.id);
  console.table(
    decisions.map((d) => ({ feature: d.key, enabled: d.enabled ? 'on' : 'off', from: d.source })),
  );
}

function isCommand(command: string): boolean {
  return ['list', 'on', 'off', 'reset'].includes(command);
}
