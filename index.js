import express from "express";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

// ─────────────────────────────────────────────
// MOCK DATA
// Replace these with real Hudl API calls or
// scraped data once you have access.
// ─────────────────────────────────────────────

const MOCK_TEAMS = [
  {
    id: "team_001",
    name: "Lowell Pioneers",
    sport: "football",
    season: "2024",
    level: "varsity",
  },
  {
    id: "team_002",
    name: "Lowell JV",
    sport: "football",
    season: "2024",
    level: "jv",
  },
];

const MOCK_ROSTER = {
  team_001: [
    { id: "p_01", name: "Marcus Bell",    number: 12, position: "QB" },
    { id: "p_02", name: "Devon Harris",   number: 24, position: "RB" },
    { id: "p_03", name: "Tyler Owens",    number: 80, position: "WR" },
    { id: "p_04", name: "Jordan Smith",   number: 54, position: "LB" },
    { id: "p_05", name: "Chris Evans",    number: 99, position: "DL" },
  ],
};

const MOCK_PLAYS = [
  {
    id: "play_001",
    game: "vs. Hammond HS",
    date: "2024-09-06",
    quarter: 1,
    down: 1,
    distance: 10,
    yard_line: 25,
    hash: "middle",
    odk: "O",
    off_form: "shotgun",
    play_type: "pass",
    play_call: "slant right",
    result: "complete",
    gain: 12,
    notes: "",
  },
  {
    id: "play_002",
    game: "vs. Hammond HS",
    date: "2024-09-06",
    quarter: 1,
    down: 2,
    distance: 4,
    yard_line: 37,
    hash: "right",
    odk: "O",
    off_form: "I-form",
    play_type: "run",
    play_call: "inside zone",
    result: "tackle",
    gain: 6,
    notes: "good blocking from LG",
  },
  {
    id: "play_003",
    game: "vs. Hammond HS",
    date: "2024-09-06",
    quarter: 2,
    down: 3,
    distance: 8,
    yard_line: 42,
    hash: "left",
    odk: "O",
    off_form: "shotgun",
    play_type: "pass",
    play_call: "dig route",
    result: "incomplete",
    gain: 0,
    notes: "pressure off left edge",
  },
  {
    id: "play_004",
    game: "vs. Hammond HS",
    date: "2024-09-06",
    quarter: 2,
    down: 4,
    distance: 8,
    yard_line: 42,
    hash: "left",
    odk: "O",
    off_form: "punt",
    play_type: "STK",
    play_call: "punt",
    result: "punt",
    gain: 38,
    notes: "",
  },
  {
    id: "play_005",
    game: "vs. Lake Central",
    date: "2024-09-13",
    quarter: 1,
    down: 1,
    distance: 10,
    yard_line: 30,
    hash: "middle",
    odk: "D",
    off_form: "spread",
    play_type: "run",
    play_call: "outside zone",
    result: "tackle",
    gain: 3,
    notes: "good contain by DE",
  },
  {
    id: "play_006",
    game: "vs. Lake Central",
    date: "2024-09-13",
    quarter: 3,
    down: 2,
    distance: 6,
    yard_line: 18,
    hash: "right",
    odk: "D",
    off_form: "shotgun",
    play_type: "pass",
    play_call: "screen left",
    result: "complete",
    gain: 14,
    notes: "missed assignment by LB",
  },
];

const MOCK_PLAYLISTS = [
  {
    id: "pl_001",
    title: "vs. Hammond HS — Full Game",
    date: "2024-09-06",
    clip_count: 58,
    url: "https://www.hudl.com/video/mock/pl_001",
  },
  {
    id: "pl_002",
    title: "vs. Lake Central — Full Game",
    date: "2024-09-13",
    clip_count: 62,
    url: "https://www.hudl.com/video/mock/pl_002",
  },
  {
    id: "pl_003",
    title: "Red Zone Situations — Week 1-3",
    date: "2024-09-20",
    clip_count: 14,
    url: "https://www.hudl.com/video/mock/pl_003",
  },
];

// ─────────────────────────────────────────────
// TOOL DEFINITIONS
// ─────────────────────────────────────────────

const TOOLS = [
  {
    name: "get_teams",
    description: "Get all teams associated with the Hudl account.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "get_roster",
    description: "Get the player roster for a specific team.",
    inputSchema: {
      type: "object",
      properties: {
        team_id: {
          type: "string",
          description: "The team ID (from get_teams).",
        },
      },
      required: ["team_id"],
    },
  },
  {
    name: "get_plays",
    description:
      "Get all logged plays. Optionally filter by game date or ODK (offense/defense/kicking).",
    inputSchema: {
      type: "object",
      properties: {
        game: {
          type: "string",
          description: "Filter by game name (partial match, e.g. 'Hammond').",
        },
        odk: {
          type: "string",
          enum: ["O", "D", "K"],
          description: "Filter by Offense, Defense, or Kicking.",
        },
      },
    },
  },
  {
    name: "search_plays",
    description:
      "Search and filter plays by down, distance, formation, play type, or result.",
    inputSchema: {
      type: "object",
      properties: {
        down: {
          type: "number",
          description: "Filter by down (1–4).",
        },
        play_type: {
          type: "string",
          enum: ["run", "pass", "STK"],
          description: "Filter by play type.",
        },
        off_form: {
          type: "string",
          description: "Filter by offensive formation (e.g. 'shotgun', 'I-form').",
        },
        min_gain: {
          type: "number",
          description: "Only return plays with gain >= this value.",
        },
        max_gain: {
          type: "number",
          description: "Only return plays with gain <= this value.",
        },
      },
    },
  },
  {
    name: "get_playlists",
    description: "Get all video playlists from Hudl.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
];

// ─────────────────────────────────────────────
// TOOL HANDLERS
// ─────────────────────────────────────────────

function handleTool(name, args) {
  switch (name) {
    case "get_teams": {
      // TODO: Replace with real Hudl API call
      // GET https://api.hudl.com/v1/teams
      return { teams: MOCK_TEAMS };
    }

    case "get_roster": {
      const { team_id } = args;
      const roster = MOCK_ROSTER[team_id] || [];
      // TODO: Replace with real Hudl API call
      // GET https://api.hudl.com/v1/teams/{team_id}/athletes
      return { team_id, players: roster };
    }

    case "get_plays": {
      let plays = [...MOCK_PLAYS];
      if (args.game) {
        plays = plays.filter((p) =>
          p.game.toLowerCase().includes(args.game.toLowerCase())
        );
      }
      if (args.odk) {
        plays = plays.filter((p) => p.odk === args.odk);
      }
      // TODO: Replace with real data source (API or scraped data)
      return { count: plays.length, plays };
    }

    case "search_plays": {
      let plays = [...MOCK_PLAYS];
      if (args.down != null) plays = plays.filter((p) => p.down === args.down);
      if (args.play_type)   plays = plays.filter((p) => p.play_type === args.play_type);
      if (args.off_form)    plays = plays.filter((p) => p.off_form?.toLowerCase().includes(args.off_form.toLowerCase()));
      if (args.min_gain != null) plays = plays.filter((p) => p.gain >= args.min_gain);
      if (args.max_gain != null) plays = plays.filter((p) => p.gain <= args.max_gain);
      // TODO: Replace with real data source
      return { count: plays.length, plays };
    }

    case "get_playlists": {
      // TODO: Replace with real Hudl API call
      // GET https://api.hudl.com/v1/playlists
      return { playlists: MOCK_PLAYLISTS };
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

// ─────────────────────────────────────────────
// MCP SERVER SETUP
// ─────────────────────────────────────────────

const server = new Server(
  { name: "hudl-mcp", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  try {
    const result = handleTool(name, args ?? {});
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  } catch (err) {
    return {
      content: [{ type: "text", text: `Error: ${err.message}` }],
      isError: true,
    };
  }
});

// ─────────────────────────────────────────────
// EXPRESS + SSE TRANSPORT
// Required for Claude.ai remote MCP connections
// ─────────────────────────────────────────────

const app = express();
app.use(express.json());

const transports = {};

// Claude connects here first to open the SSE stream
app.get("/sse", async (req, res) => {
  const transport = new SSEServerTransport("/messages", res);
  transports[transport.sessionId] = transport;

  res.on("close", () => {
    delete transports[transport.sessionId];
  });

  await server.connect(transport);
});

// Claude sends tool calls here
app.post("/messages", async (req, res) => {
  const sessionId = req.query.sessionId;
  const transport = transports[sessionId];

  if (!transport) {
    return res.status(404).json({ error: "Session not found" });
  }

  await transport.handlePostMessage(req, res);
});

// Health check — Railway uses this to confirm the server is up
app.get("/health", (_req, res) => res.json({ status: "ok", server: "hudl-mcp" }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Hudl MCP server running on port ${PORT}`);
});
