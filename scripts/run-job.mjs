// Run a scheduled job once against the emulators (the v13 emulator doesn't run schedules): `node scripts/run-job.mjs <name>`.
process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';

const jobs = await import('../functions/src/jobs.js');
const name = process.argv[2];
if (typeof jobs[name] !== 'function') {
  console.error(`Unknown job "${name}". Jobs: ${Object.keys(jobs).join(', ')}`);
  process.exit(1);
}
console.warn(name, await jobs[name](new Date()));
