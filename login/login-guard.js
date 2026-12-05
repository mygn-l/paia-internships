import login_service from "./login-service.js";

export default function login_guard(req, res, next) {
  if (login_service.session_ok(req.get("cookie")) || login_service.basic_ok(req.get("authorization"))) {
    return next();
  }
  if (req.path.startsWith("/api/") || req.path.startsWith("/mcp")) {
    return res.status(401).send({ error: "sign in first" });
  }
  return res.redirect(303, "/login");
}
