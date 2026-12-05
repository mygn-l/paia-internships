import { z } from "zod";

import entry_config from "./entry-config.js";
import entry_service from "./entry-service.js";

const list = z.enum(entry_config.LISTS);
const name = z.string().describe("an entry's name; part of it is enough");

function answer(result) {
  return { content: [{ type: "text", text: typeof result === "string" ? result : JSON.stringify(result) }] };
}

export default function register(server) {
  server.registerTool("groups", {
    description: "The groups of one of the user's internship lists, each with how many entries it has.",
    inputSchema: { list: list },
  }, async function (args) {
    const counts = {};
    for (const entry of await entry_service.entries(args.list)) {
      counts[entry.group] = (counts[entry.group] || 0) + 1;
    }
    return answer(counts);
  });

  server.registerTool("entries", {
    description: "The entries of one group of a list, with their details.",
    inputSchema: { list: list, group: z.string() },
  }, async function (args) {
    return answer((await entry_service.entries(args.list)).filter((e) => e.group === args.group));
  });

  server.registerTool("find", {
    description: `The entries of a list whose name contains the given text, at most ${entry_config.MATCH_LIMIT}.`,
    inputSchema: { list: list, name: name },
  }, async function (args) {
    return answer((await entry_service.find(args.list, args.name)).slice(0, entry_config.MATCH_LIMIT));
  });

  server.registerTool("add", {
    description: `Add an entry to a list, in a group (${entry_config.NEW_GROUP} if none). Jobs have no group.`,
    inputSchema: { list: list, name: z.string(), group: z.string().optional() },
  }, async function (args) {
    await entry_service.add(args.list, args.name, args.group);
    return answer(`added ${args.name.trim()} to ${args.list}`);
  });

  server.registerTool("set", {
    description: "Set an entry's details: applied (a count), later (true or false), opens, deadline and checked "
      + "(dates as YYYY-MM-DD). A job has only checked, as true or false. 0, false or an empty date removes a detail.",
    inputSchema: {
      list: list,
      name: name,
      details: z.object({
        applied: z.number().int().min(0).optional(),
        later: z.boolean().optional(),
        opens: z.string().optional(),
        deadline: z.string().optional(),
        checked: z.union([z.string(), z.boolean()]).optional(),
      }),
    },
  }, async function (args) {
    const entry = await entry_service.one(args.list, args.name);
    await entry_service.set_details(args.list, entry.name, args.details);
    return answer(await entry_service.one(args.list, entry.name));
  });

  server.registerTool("applied", {
    description: "Count one more application to an entry.",
    inputSchema: { list: list, name: name },
  }, async function (args) {
    const entry = await entry_service.one(args.list, args.name);
    await entry_service.set_details(args.list, entry.name, { applied: (entry.applied || 0) + 1 });
    return answer(await entry_service.one(args.list, entry.name));
  });

  server.registerTool("remove", {
    description: "Remove an entry from a list.",
    inputSchema: { list: list, name: name },
  }, async function (args) {
    const entry = await entry_service.one(args.list, args.name);
    await entry_service.remove(args.list, entry.name);
    return answer(`removed ${entry.name} from ${args.list}`);
  });
}
