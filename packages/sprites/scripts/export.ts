import { join } from "node:path";
import { exportArt } from "../src/export";
import { writeContactSheet } from "./contact-sheet";

const outDir = process.argv[2] ?? join(import.meta.dir, "../dist/art");
const { files } = exportArt(outDir);
await writeContactSheet(outDir);
console.log(`wrote ${files.length} files to ${outDir}`);
