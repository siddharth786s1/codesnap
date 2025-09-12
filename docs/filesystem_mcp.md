Local Filesystem MCP Server — Quick Setup

This document explains how to run the minimal local MCP server included in `server/` and how to connect an SSE-capable MCP client (like the GitMCP VSCode integration).

Files created
- `server/` — Node.js SSE server
- `mcp_docs/` — sample docs served by the server
- `server/Dockerfile` — Dockerfile to run the server in a container

Run locally (no Docker)

```
cd server
npm ci
node index.js
# server listens on http://localhost:3000 by default
```

Run with Docker

```
docker build -t local-mcp-server ./server
docker run -p 3000:3000 --env PORT=3000 local-mcp-server
```

Test the SSE endpoint

```
curl -N http://localhost:3000/mcp
```

Example `.vscode/mcp.json` entry

```
{
  "servers": {
    "Local MCP": {
      "type": "sse",
      "url": "http://localhost:3000/mcp"
    }
  }
}
```

Notes
- The server sends an initial `snapshot` event with all docs and `update` events when files change.
- It's intentionally minimal; extend it to support authentication, more event types, or alternative transport (WebSocket).
