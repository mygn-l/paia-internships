import mongoose from "mongoose";

import config from "../config.js";

export default async function connect() {
  for (const key of config.ENV_KEYS) {
    if (!process.env[key]) {
      throw new Error(`.env must define ${key}`);
    }
  }
  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: config.DB_NAME,
    serverSelectionTimeoutMS: config.DB_TIMEOUT_MS,
  });
}
