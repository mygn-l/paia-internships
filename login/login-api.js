import express from "express";
import path from "path";
import { setTimeout } from "timers/promises";

import config from "../config.js";
import login_service from "./login-service.js";

const PAGE = path.resolve(import.meta.dirname, "../public/login.html");

const router = express.Router();

router.get("/login", function (req, res) {
  return res.sendFile(PAGE);
});

router.post("/login",
  express.urlencoded({ extended: false }),
  async function (req, res) {
    if (!login_service.credentials_ok(String(req.body.name ?? ""), String(req.body.password ?? ""))) {
      await setTimeout(config.FAIL_WAIT_MS);
      return res.redirect(303, "/login?wrong");
    }
    res.cookie(login_service.COOKIE, login_service.new_session(), {
      maxAge: config.SESSION_DAYS * 86400 * 1000,
      httpOnly: true,
      secure: true,
      sameSite: "lax",
    });
    return res.redirect(303, "/");
  }
);

export default router;
