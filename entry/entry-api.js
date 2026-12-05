import express from "express";
import { body } from "express-validator";

import validated from "../lib/validated.js";
import entry_service from "./entry-service.js";

const router = express.Router();

router.get("/:list", async function (req, res) {
  return res.send(await entry_service.page(req.params.list));
});

router.post("/:list",
  body("name").isString().withMessage("name must be text"),
  body("group").optional().isString().withMessage("group must be text"),
  validated,
  async function (req, res) {
    await entry_service.add(req.params.list, req.body.name, req.body.group);
    return res.send(await entry_service.page(req.params.list));
  }
);

router.post("/:list/details",
  body("name").isString().withMessage("name must be text"),
  validated,
  async function (req, res) {
    const { name, ...details } = req.body;
    await entry_service.set_details(req.params.list, name, details);
    return res.send(await entry_service.page(req.params.list));
  }
);

router.post("/:list/remove",
  body("name").isString().withMessage("name must be text"),
  validated,
  async function (req, res) {
    await entry_service.remove(req.params.list, req.body.name);
    return res.send(await entry_service.page(req.params.list));
  }
);

export default router;
