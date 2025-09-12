const http = require('http');
const https = require('https');
const url = require('url');

if (process.argv.length < 3) {
  console.error('Usage: node mcp_client.js <MCP_URL>');
  process.exit(1);
}

const target = process.argv[2];
const parsed = url.parse(target);
const client = parsed.protocol === 'https:' ? https : http;

console.log('Connecting to', target);

const req = client.request(target, { headers: { Accept: 'text/event-stream' } }, (res) => {
  res.setEncoding('utf8');
  res.on('data', (chunk) => {
    process.stdout.write(chunk);
  });
  res.on('end', () => console.log('\nConnection closed by server'));
});

req.on('error', (err) => console.error('Request error', err));
req.end();
