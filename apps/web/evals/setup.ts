import { writeFileSync } from "node:fs";
import path from "node:path";

/** Each run starts a fresh report; the suites add to it in whatever order they run. */
export default function setup() {
  writeFileSync(path.resolve(__dirname, "last-report.md"), `# AI sifat sinovi\n\nSana: ${new Date().toISOString().slice(0, 10)}.\n`);
}
