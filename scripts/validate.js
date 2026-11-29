// Health gate for the dataset. Every workflow runs this before it builds,
// publishes, or commits. Exit code 1 means the data is not fit to ship.
//
// Usage: node scripts/validate.js [--strict] [--json] [--queue]
//   --strict  treat warnings as errors
//   --json    print the report as JSON
//   --queue   list every warning (the maintainer's review queue)

const { checkDataset } = require('./lib/dataset');

const strict = process.argv.includes('--strict');
const asJson = process.argv.includes('--json');
const showQueue = process.argv.includes('--queue');

const report = checkDataset();
const failed = report.errors.length > 0 || (strict && report.warnings.length > 0);

if (asJson) {
  console.log(JSON.stringify({
    ok: !failed, errors: report.errors, warnings: report.warnings, stats: report.stats,
  }, null, 2));
} else {
  const { stats } = report;
  console.log(`Terms: ${stats.total} (${stats.validated} validated, ${stats.candidates} candidates, ${stats.rejected} rejected)`);
  console.log(`Layer 1 among validated: ${stats.layer1} of ${stats.validated} (${stats.layer1Pct}%)`);
  console.log(`Mental model: ${stats.mentalModel.confirmed || 0} confirmed, ${stats.mentalModel.draft || 0} draft`);
  console.log(`Terms with annotations: ${stats.annotated}`);
  console.log('Per domain (validated / candidates):');
  for (const d of stats.byDomain) console.log(`  ${String(d.id).padStart(2)}  ${d.name.padEnd(28)} ${String(d.count).padStart(3)} / ${d.candidates}`);
  if (report.warnings.length) {
    console.log(`\n${report.warnings.length} item(s) in the review queue.${showQueue ? '' : ' Run with --queue to list them.'}`);
    if (showQueue) report.warnings.forEach((w) => console.log(`  review: ${w}`));
  }
  if (report.errors.length) {
    console.log(`\n${report.errors.length} error(s):`);
    report.errors.forEach((e) => console.log(`  error: ${e}`));
  }
  console.log(failed ? '\nFAILED. Fix the errors above.' : '\nOK. Dataset is healthy.');
}

process.exit(failed ? 1 : 0);
