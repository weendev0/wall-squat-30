// Writes one daily reminder calendar file (.ics) per picker time into the built website,
// for example dist/wall-squat-30/browser/reminders/daily-reminder-2000.ics (spec BR-26).
//
// Why published files? Settings opens the chosen file in Safari, and Safari shows the
// iPhone "Add to Calendar" screen for a calendar file it downloads from a website.
// A file made inside the Home Screen app cannot do that.
//
// The text comes from the app's own code (daily-reminder-calendar.ts), so the published
// files and the "Share file instead" button always give the same event.
//
// Usage: node tools/make-reminder-files.mjs <built website folder>

import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const [outputFolder] = process.argv.slice(2);
if (!outputFolder) {
  console.error('Usage: node tools/make-reminder-files.mjs <built website folder>');
  process.exit(1);
}

// Turn the TypeScript into one JavaScript module in memory, then import it.
const bundle = await build({
  stdin: {
    contents: `
      export { reminderTimeOptions } from './src/app/domain/reminder-time';
      export {
        buildDailyReminderCalendar,
        reminderFilePath,
      } from './src/app/application/reminders/daily-reminder-calendar';
    `,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
});
const code = Buffer.from(bundle.outputFiles[0].text).toString('base64');
const { reminderTimeOptions, buildDailyReminderCalendar, reminderFilePath } = await import(
  `data:text/javascript;base64,${code}`
);

const firstDay = new Date().toISOString().slice(0, 10); // the day of the deploy
const times = reminderTimeOptions();

await mkdir(join(outputFolder, 'reminders'), { recursive: true });
for (const time of times) {
  const calendar = buildDailyReminderCalendar(time, firstDay);
  await writeFile(join(outputFolder, reminderFilePath(time)), calendar);
}
console.log(`Wrote ${times.length} reminder files to ${join(outputFolder, 'reminders')}`);
