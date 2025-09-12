Third-party API Integrations — Quick Setup & Examples

This file lists quick start steps and sample code for common APIs you mentioned: Perplexity, ElevenLabs, Exa (E2B/Microsandbox), and Globalping. These are all external APIs that require account signups and API keys.

Security note
- Store API keys in environment variables, not in source control. Use `.env` files locally and a secrets manager for production.

1) ElevenLabs (text-to-speech)

- Signup: https://elevenlabs.io/
- Install (JavaScript): `npm install --save @elevenlabs/elevenlabs` (example package name — check docs)

JavaScript example:

```
const ElevenLabs = require('@elevenlabs/elevenlabs');
const client = new ElevenLabs({ apiKey: process.env.ELEVENLABS_API_KEY });
const audio = await client.textToSpeech('Hello world');
```

Python example:

```
from elevenlabs import ElevenLabs
client = ElevenLabs(api_key=os.environ['ELEVENLABS_API_KEY'])
client.text_to_speech('Hello world', output='hello.wav')
```

2) Perplexity (search/LLM API)

- Signup: https://www.perplexity.ai/ (developer docs may be separate)
- Example (hypothetical) Python snippet using requests:

```
import os, requests
resp = requests.post('https://api.perplexity.ai/v1/query', json={'q': 'Explain MCP'}, headers={'Authorization': f"Bearer {os.environ['PERPLEXITY_KEY']}"})
print(resp.json())
```

3) Exa / Microsandbox / E2B (sandboxing APIs)

- These services provide an API to run code in a secure sandbox. You must sign up and obtain an API key.
- General pattern (HTTP):

```
POST /run
Authorization: Bearer <API_KEY>
Content-Type: application/json

{ "language": "python", "code": "print('hello')" }
```

4) Globalping (monitoring/HTTP testing)

- Globalping is a monitoring service; sign up for an account and follow their API docs to create checks.
- Example: use their API to create an HTTP check and poll results via the dashboard or webhook.

General tips
- Use official SDKs where available; otherwise use `fetch`/`axios` (JS) or `requests` (Python).
- Provide robust error handling and rate-limit retries.
- For local development, set environment variables in `.env` and use `dotenv` or the language-specific loader.

Sample `.env` keys (example):

```
ELEVENLABS_API_KEY=...
PERPLEXITY_API_KEY=...
E2B_API_KEY=...
GLOBALPING_API_KEY=...
```
