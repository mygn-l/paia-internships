import mongoose from "mongoose";

import entry_config from "./entry-config.js";

const DATE = { validator: (date) => date === undefined || /^\d{4}-\d{2}-\d{2}$/.test(date), message: "{PATH} must be a date as YYYY-MM-DD" };

const name = {
  type: String,
  trim: true,
  required: [true, `name must be 1 to ${entry_config.NAME_MAX} characters`],
  maxlength: [entry_config.NAME_MAX, `name must be 1 to ${entry_config.NAME_MAX} characters`],
};

const key = { type: String, required: true, unique: true };

const entry_schema = new mongoose.Schema({
  name: name,
  key: key,
  group: {
    type: String,
    trim: true,
    required: [true, `group must be 1 to ${entry_config.TEXT_MAX} characters`],
    maxlength: [entry_config.TEXT_MAX, `group must be 1 to ${entry_config.TEXT_MAX} characters`],
  },
  countries: { type: [{ type: String, trim: true, maxlength: entry_config.TEXT_MAX }], default: undefined },
  open_internship: Boolean,
  applied: { type: Number, min: [0, "applied must be 0 or more"], validate: { validator: Number.isInteger, message: "applied must be a whole number" } },
  later: Boolean,
  opens: { type: String, validate: DATE },
  deadline: { type: String, validate: DATE },
  checked: { type: String, validate: DATE },
}, { versionKey: false });

const job_schema = new mongoose.Schema({
  name: name,
  key: key,
  checked: Boolean,
}, { versionKey: false });

const models = {};
for (const list of entry_config.LISTS) {
  models[list] = mongoose.model(list, list === "jobs" ? job_schema : entry_schema, list);
}

export default models;
