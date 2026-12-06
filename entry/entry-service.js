import HttpError from "../lib/http-error.js";
import entry_config from "./entry-config.js";
import models from "./entry-model.js";

const service = {};

function is_date(text) {
  const day = new Date(text + "T00:00:00Z");
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !isNaN(day) && day.toISOString().startsWith(text);
}

const COUNT = [(value) => Number.isInteger(value) && value >= 0, "a whole number, 0 or more"];
const FLAG = [(value) => typeof value === "boolean", "true or false"];
const DATE = [(value) => typeof value === "string" && (value.trim() === "" || is_date(value.trim())), "a date as YYYY-MM-DD"];

const FIELDS = { applied: COUNT, later: FLAG, opens: DATE, deadline: DATE, checked: DATE };
const JOB_FIELDS = { checked: FLAG };

function model_of(list) {
  if (!entry_config.LISTS.includes(list)) {
    throw new HttpError(404, `no list called '${list}'`);
  }
  return models[list];
}

function nothing(value) {
  return value === 0 || value === false || value === "";
}

service.normalize = function (name) {
  const plain = name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/ß/g, "ss");
  return plain.replace(/[^\p{L}\p{N}]+/gu, " ").trim();
};

service.group_of = function (list, entry) {
  if (list !== "jobs") {
    return entry.group || entry_config.NEW_GROUP;
  }
  const first = entry.name.charAt(0).toUpperCase();
  if (/\p{N}/u.test(first)) {
    return "0-9";
  }
  return /\p{L}/u.test(first) ? first : entry_config.NEW_GROUP;
};

service.to_page = function (list, entries) {
  const groups = new Map();
  const details = {};
  for (const entry of entries) {
    const group = service.group_of(list, entry);
    groups.set(group, [...(groups.get(group) || []), entry.name]);
    const shown = Object.fromEntries(entry_config.DETAIL_FIELDS.filter((f) => entry[f]).map((f) => [f, entry[f]]));
    if (Object.keys(shown).length) {
      details[entry.name] = shown;
    }
  }
  if (!groups.has(entry_config.NEW_GROUP)) {
    groups.set(entry_config.NEW_GROUP, []);
  }
  const page = { groups: [...groups].map(([name, items]) => ({ name: name, items: items })), details: details };
  if (list === "companies") {
    page.openInternships = entries.filter((e) => e.open_internship === true).map((e) => e.name);
  }
  return page;
};

service.check_details = function (list, details) {
  const allowed = list === "jobs" ? JOB_FIELDS : FIELDS;
  const checked = {};
  for (const [field, value] of Object.entries(details)) {
    if (!Object.hasOwn(allowed, field)) {
      throw new HttpError(400, `${list} have no field '${field}'`);
    }
    const [ok, what] = allowed[field];
    if (!ok(value)) {
      throw new HttpError(400, `${field} must be ${what}`);
    }
    checked[field] = typeof value === "string" ? value.trim() : value;
  }
  return checked;
};

service.entries = async function (list) {
  const entries = await model_of(list).find({}, { _id: 0, key: 0 }).sort({ _id: 1 }).lean();
  return entries.map((e) => ({ ...e, group: service.group_of(list, e) }));
};

service.page = async function (list) {
  return service.to_page(list, await model_of(list).find({}, { _id: 0, key: 0 }).sort({ _id: 1 }).lean());
};

service.find = async function (list, text) {
  const key = service.normalize(text);
  if (!key) {
    throw new HttpError(400, "nothing to search for");
  }
  return (await service.entries(list)).filter((e) => service.normalize(e.name).includes(key));
};

service.one = async function (list, text) {
  const found = await service.find(list, text);
  const exact = found.find((e) => service.normalize(e.name) === service.normalize(text));
  if (exact) {
    return exact;
  }
  if (found.length === 0) {
    throw new HttpError(404, `no entry named like '${text}'`);
  }
  if (found.length > 1) {
    const names = found.slice(0, entry_config.MATCH_LIMIT).map((e) => e.name).join(", ");
    throw new HttpError(404, `more than one entry could be '${text}': ${names}`);
  }
  return found[0];
};

service.add = async function (list, name, group) {
  const model = model_of(list);
  const entry = { name: name, key: service.normalize(name) };
  if (list !== "jobs") {
    entry.group = group ?? entry_config.NEW_GROUP;
  }
  try {
    await model.create(entry);
  } catch (error) {
    if (error.code === 11000) {
      throw new HttpError(409, `'${name.trim()}' is already in ${list}`);
    }
    throw error;
  }
};

service.set_details = async function (list, name, details) {
  const model = model_of(list);
  const checked = service.check_details(list, details);
  const set = Object.fromEntries(Object.entries(checked).filter(([, value]) => !nothing(value)));
  const unset = Object.fromEntries(Object.entries(checked).filter(([, value]) => nothing(value)).map(([field]) => [field, ""]));
  const changes = {};
  if (Object.keys(set).length) {
    changes.$set = set;
  }
  if (Object.keys(unset).length) {
    changes.$unset = unset;
  }
  const filter = { key: service.normalize(name) };
  const found = Object.keys(changes).length
    ? (await model.updateOne(filter, changes, { runValidators: true })).matchedCount
    : await model.countDocuments(filter);
  if (found === 0) {
    throw new HttpError(404, `'${name}' is not in ${list}`);
  }
};

service.add_application = async function (list, name) {
  const model = model_of(list);
  service.check_details(list, { applied: 1 });
  if ((await model.updateOne({ key: service.normalize(name) }, { $inc: { applied: 1 } })).matchedCount === 0) {
    throw new HttpError(404, `'${name}' is not in ${list}`);
  }
};

service.remove = async function (list, name) {
  if ((await model_of(list).deleteOne({ key: service.normalize(name) })).deletedCount === 0) {
    throw new HttpError(404, `'${name}' is not in ${list}`);
  }
};

service.seed = async function (lists) {
  const unknown = Object.keys(lists).filter((list) => !entry_config.LISTS.includes(list));
  if (unknown.length) {
    throw new Error(`unknown lists: ${unknown.join(", ")}`);
  }
  const ready = {};
  for (const [list, entries] of Object.entries(lists)) {
    ready[list] = [];
    for (const entry of entries) {
      const fields = list === "jobs" ? { name: entry } : { group: entry_config.NEW_GROUP, ...entry };
      const document = new models[list]({ ...fields, key: service.normalize(String(fields.name)) });
      await document.validate().catch(function (error) {
        throw new Error(`${list}: ${JSON.stringify(entry)}: ${Object.values(error.errors)[0].message}`);
      });
      ready[list].push(document.toObject());
    }
  }
  const added = {};
  for (const [list, documents] of Object.entries(ready)) {
    const operations = documents.map(({ _id, ...document }) => ({
      updateOne: { filter: { key: document.key }, update: { $setOnInsert: document }, upsert: true },
    }));
    added[list] = operations.length ? (await models[list].bulkWrite(operations, { ordered: false })).upsertedCount : 0;
  }
  return added;
};

export default service;
