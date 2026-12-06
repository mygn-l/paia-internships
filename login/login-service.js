import crypto from "crypto";

import config from "../config.js";

const COOKIE = "session";

const service = {};

function same(a, b) {
  const hash = (text) => crypto.createHash("sha256").update(text).digest();
  return crypto.timingSafeEqual(hash(a), hash(b));
}

function signature(expiry) {
  const secret = crypto.createHash("sha256").update("site session:" + process.env.PASSWORD).digest();
  return crypto.createHmac("sha256", secret).update(String(expiry)).digest("hex");
}

service.COOKIE = COOKIE;

service.credentials_ok = function (name, password) {
  const name_ok = same(name.trim().toLowerCase(), process.env.NAME.toLowerCase());
  const password_ok = same(password, process.env.PASSWORD);
  return name_ok && password_ok;
};

service.new_session = function () {
  const expiry = Math.floor(Date.now() / 1000) + config.SESSION_DAYS * 86400;
  return `${expiry}.${signature(expiry)}`;
};

service.session_ok = function (cookie_header) {
  for (const part of (cookie_header || "").split(";")) {
    const [name, value = ""] = part.trim().split("=");
    const [expiry, given = ""] = value.split(".");
    if (name === COOKIE && /^\d+$/.test(expiry) && Number(expiry) > Date.now() / 1000) {
      return same(given, signature(Number(expiry)));
    }
  }
  return false;
};

service.basic_ok = function (authorization_header) {
  const encoded = /^basic\s+(\S+)$/i.exec(authorization_header || "")?.[1];
  const decoded = encoded ? Buffer.from(encoded, "base64").toString() : "";
  const colon = decoded.indexOf(":");
  return colon >= 0 && service.credentials_ok(decoded.slice(0, colon), decoded.slice(colon + 1));
};

export default service;
