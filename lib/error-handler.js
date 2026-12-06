import mongoose from "mongoose";

import HttpError from "./http-error.js";

export default function error_handler(error, req, res, next) {
  if (error instanceof HttpError) {
    return res.status(error.status).send({ error: error.message });
  }
  if (error instanceof mongoose.Error.ValidationError) {
    return res.status(400).send({ error: Object.values(error.errors)[0].message });
  }
  if (error instanceof mongoose.Error.CastError) {
    return res.status(400).send({ error: `${error.path} has the wrong type` });
  }
  if (error.type === "entity.parse.failed") {
    return res.status(400).send({ error: "the request is not valid JSON" });
  }
  if (error.expose && error.status >= 400 && error.status < 500) {
    return res.status(error.status).send({ error: error.message });
  }
  console.error(error);
  return res.status(500).send({ error: "server error" });
}
