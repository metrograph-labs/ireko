// This script writes `strategy-catalog.json` of the package: `node scripts/write-catalog.ts`. The script `version` of the package starts it, so a release holds its own version.
import { readFileSync, writeFileSync } from "node:fs";
import { writeStrategyCatalog } from "@mark1russell7/layout-contract";
import { strategyCatalog } from "../src/catalog/index.ts";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };
writeFileSync(new URL("../strategy-catalog.json", import.meta.url), writeStrategyCatalog(strategyCatalog, version));
