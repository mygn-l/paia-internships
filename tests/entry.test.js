import assert from "node:assert/strict";
import test from "node:test";

import entry_config from "../entry/entry-config.js";
import models from "../entry/entry-model.js";
import entry_service from "../entry/entry-service.js";

function refused(call, status) {
  assert.throws(call, (error) => error.status === status);
}

test("names match ignoring case, accents and punctuation", function () {
  assert.equal(entry_service.normalize("  Vidéotron, Inc. "), "videotron inc");
  assert.equal(entry_service.normalize("A&B-Labs"), "a b labs");
  assert.equal(entry_service.normalize("Straße_Co"), "strasse co");
});

test("details keep 0, false and an empty date, and trim dates", function () {
  assert.deepEqual(entry_service.check_details("companies", { applied: 0, later: false }), { applied: 0, later: false });
  assert.deepEqual(entry_service.check_details("events", { opens: "", deadline: " 2027-01-16 " }), { opens: "", deadline: "2027-01-16" });
  assert.deepEqual(entry_service.check_details("jobs", { checked: true }), { checked: true });
});

test("details refuse null, wrong types, bad dates and unknown fields", function () {
  for (const details of [{ applied: null }, { applied: "1" }, { applied: true }, { applied: -1 }, { applied: 1.5 },
    { later: 1 }, { deadline: "2027-13-40" }, { deadline: "2027-02-30" }, { color: "red" }]) {
    refused(() => entry_service.check_details("companies", details), 400);
  }
  refused(() => entry_service.check_details("jobs", { applied: 1 }), 400);
  refused(() => entry_service.check_details("jobs", { checked: "2027-01-01" }), 400);
});

test("entries are grouped in the order they were added, with Unclassified always there", function () {
  const entries = [{ name: "Google", group: "Big Tech", open_internship: true, applied: 2, later: true },
    { name: "Meta", group: "Big Tech", open_internship: false }, { name: "Acme" }, { name: "Tiny", group: "Startups", applied: 0, deadline: "" }];
  const page = entry_service.to_page("companies", entries);
  assert.deepEqual(page.groups, [{ name: "Big Tech", items: ["Google", "Meta"] }, { name: entry_config.NEW_GROUP, items: ["Acme"] },
    { name: "Startups", items: ["Tiny"] }]);
  assert.deepEqual(page.details, { Google: { applied: 2, later: true } });
  assert.deepEqual(page.openInternships, ["Google"]);
  assert.deepEqual(entry_service.to_page("events", [{ name: "E", group: "G", deadline: "2027-01-16" }]),
    { groups: [{ name: "G", items: ["E"] }, { name: entry_config.NEW_GROUP, items: [] }], details: { E: { deadline: "2027-01-16" } } });
});

test("jobs are grouped by first letter, digits together, anything else Unclassified", function () {
  const page = entry_service.to_page("jobs", [{ name: "3D Animator" }, { name: "Accountant" }, { name: "actor" }, { name: "Zoologist" }, { name: "#hashtag" }]);
  assert.deepEqual(page.groups, [{ name: "0-9", items: ["3D Animator"] }, { name: "A", items: ["Accountant", "actor"] },
    { name: "Z", items: ["Zoologist"] }, { name: entry_config.NEW_GROUP, items: ["#hashtag"] }]);
});

test("the models refuse an empty or long name, and an empty group", async function () {
  await assert.rejects(new models.companies({ name: " ", key: "x", group: "G" }).validate());
  await assert.rejects(new models.companies({ name: "x".repeat(entry_config.NAME_MAX + 1), key: "x", group: "G" }).validate());
  await assert.rejects(new models.events({ name: "E", key: "e", group: "" }).validate());
  await new models.jobs({ name: "Robot", key: "robot" }).validate();
});
