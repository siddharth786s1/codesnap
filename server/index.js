require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');
const chokidar = require('chokidar');
const cors = require('cors');

const PORT = process.env.PORT || 3000;
const DOCS_DIR = path.resolve(__dirname, '..', 'mcp_docs');

const app = express();
app.use(cors());

function loadDocs() {
  if (!fs.existsSync(DOCS_DIR)) return [];
  return fs.readdirSync(DOCS_DIR).map(fname => {
    const full = path.join(DOCS_DIR, fname);
    return {
      path: fname,
      content: fs.readFileSync(full, 'utf8'),
      updated_at: fs.statSync(full).mtime.toISOString()
    };
  });
}

app.get('/health', (req, res) => res.json({ ok: true }));

app.get('/mcp', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.flushHeaders && res.flushHeaders();

  // send initial snapshot
  const snapshot = { docs: loadDocs() };
  res.write(`event: snapshot\n`);
  res.write(`data: ${JSON.stringify(snapshot)}\n\n`);

  // keepalive every 20s
  const keep = setInterval(() => {
    res.write(`event: keepalive\n`);
    res.write(`data: ${JSON.stringify({ t: new Date().toISOString() })}\n\n`);
  }, 20000);

  // Watch for changes and send update events
  const watcher = chokidar.watch(DOCS_DIR, { ignoreInitial: true });
  const sendUpdate = (filePath) => {
    const fname = path.basename(filePath);
    const item = {
      path: fname,
      content: fs.readFileSync(filePath, 'utf8'),
      updated_at: fs.statSync(filePath).mtime.toISOString()
    };
    res.write(`event: update\n`);
    res.write(`data: ${JSON.stringify({ docs: [item] })}\n\n`);
  };

  watcher.on('add', sendUpdate).on('change', sendUpdate).on('unlink', (fp) => {
    const fname = path.basename(fp);
    res.write(`event: remove\n`);
    res.write(`data: ${JSON.stringify({ path: fname })}\n\n`);
  });

  req.on('close', () => {
    clearInterval(keep);
    watcher.close();
  });
});

app.listen(PORT, () => console.log(`MCP server listening on http://localhost:${PORT}`));
