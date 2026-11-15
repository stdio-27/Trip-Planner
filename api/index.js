// Vercel-only entry. Render/local startup continues through server/index.js.
import { createApp } from "../server/app.js";
import { loadData } from "../server/data/index.js";
import { accessSync } from "node:fs";

// Explicit, Vercel-only asset references let nft see the shared loader's dynamic
// filenames. Check existence without reading or parsing the large datasets twice.
accessSync(new URL("../server/data/airports.json", import.meta.url));
accessSync(new URL("../server/data/districts.json", import.meta.url));
accessSync(new URL("../server/data/flightRoutes.json", import.meta.url));
accessSync(new URL("../server/data/junctionGraph.json.gz", import.meta.url));
accessSync(new URL("../server/data/majorJunctions.json", import.meta.url));
accessSync(new URL("../server/data/provenance.json", import.meta.url));
accessSync(new URL("../server/data/report.json", import.meta.url));
accessSync(new URL("../server/data/stateAliases.json", import.meta.url));
accessSync(new URL("../server/data/states.json", import.meta.url));
accessSync(new URL("../server/data/stations.json", import.meta.url));
accessSync(new URL("../docs/DATA_SOURCES.md", import.meta.url));

loadData();
export default createApp();
