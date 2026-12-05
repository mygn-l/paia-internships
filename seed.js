import mongoose from "mongoose";

import default_entries from "./entry/default-entries.json" with { type: "json" };
import entry_service from "./entry/entry-service.js";
import connect from "./lib/db.js";

await connect();
const added = await entry_service.seed(default_entries);
for (const [list, count] of Object.entries(added)) {
  console.log(`${list}: ${count} added, ${default_entries[list].length - count} already there`);
}
await mongoose.disconnect();
