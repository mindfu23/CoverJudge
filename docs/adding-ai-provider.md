# Adding a New AI Provider

This guide explains how to add a new AI provider to CoverJudge.

## Overview

CoverJudge uses a modular approach for AI providers. The architecture is split
into two layers:

- **Client service** (`web/src/services/ai/*.js`) — a thin module that exports
  `generateSummary(bookInfo)` and POSTs `{ provider, bookInfo }` to the
  `/.netlify/functions/ai-summary` proxy. **No API key ever lives here.**
- **Server proxy** (`web/netlify/functions/ai-summary.js`) — reads the secret
  key from `process.env`, calls the provider, and returns `{ summary }`.

> **Security:** secret keys are read server-side only. **Never** read an API key
> in client code (`import.meta.env.VITE_*`) — `VITE_`-prefixed vars are inlined
> into the public client bundle and recoverable via view-source.

## Steps to Add a New AI Provider

### 1. Add a provider handler to the proxy

In `web/netlify/functions/ai-summary.js`, add a `call…` helper that reads the
key from `process.env` and register it in the `PROVIDERS` map. For example, to
add "NewAI":

```javascript
const callNewAI = async (prompt) => {
  const apiKey = process.env.NEWAI_API_KEY;
  if (!apiKey) throw new Error('NEWAI_API_KEY is not configured');

  const res = await fetch('https://api.newai.com/v1/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      // Provider-specific parameters. `prompt` and SYSTEM_PROMPT are already
      // built for you in the proxy.
      prompt,
      max_tokens: 1000,
      temperature: 0.7,
    }),
  });
  if (!res.ok) throw new Error(`NewAI API error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  // Extract the summary — this varies per provider (see "Response Format" below).
  return data.completion;
};

const PROVIDERS = {
  perplexity: callPerplexity,
  openai: callOpenAI,
  claude: callClaude,
  gemini: callGemini,
  newai: callNewAI, // <-- register your provider here
};
```

The shared `createPrompt(bookInfo)` and `SYSTEM_PROMPT` already exist in the
proxy, so you don't need to rebuild the prompt per provider.

### 2. Create the client service file

Create `web/src/services/ai/newai.js` — a thin wrapper that just names the
provider. It is identical to the other service files apart from the `provider`
value:

```javascript
// web/src/services/ai/newai.js
import axios from 'axios';

const ENDPOINT = '/.netlify/functions/ai-summary';

export const generateSummary = async (bookInfo) => {
  try {
    const response = await axios.post(ENDPOINT, { provider: 'newai', bookInfo });
    return response.data.summary;
  } catch (error) {
    console.error('Error generating summary with NewAI:', error);
    const message =
      error.response?.data?.error || 'Failed to generate summary using NewAI';
    throw new Error(message);
  }
};

export default {
  generateSummary,
};
```

### 3. Add the environment variable

Add the **secret** key (no `VITE_` prefix) to `.env.example` and `web/.env.example`:

```bash
NEWAI_API_KEY=
```

Add your actual key to `web/.env` (for `netlify dev`) and to the Netlify
dashboard for deploys.

### 4. Update the AISummary Component

Import and register your new provider in `web/src/components/AISummary.jsx`:

```javascript
// Add import at the top
import * as newai from '../services/ai/newai';

// Add to AI_PROVIDERS object
const AI_PROVIDERS = {
  openai: { name: 'OpenAI ChatGPT', service: openai },
  gemini: { name: 'Google Gemini', service: gemini },
  claude: { name: 'Anthropic Claude', service: claude },
  perplexity: { name: 'Perplexity AI', service: perplexity },
  newai: { name: 'NewAI', service: newai } // Add your provider here
};
```

### 5. Test Your Integration

1. Add your API key to `web/.env`
2. Run the dev server **with functions**: `npx netlify dev`
3. Select your new AI provider from the dropdown
4. Test generating a summary

## API-Specific Considerations

### Authentication

Different APIs use different authentication methods (all applied **server-side**
in the proxy):
- **Bearer Token**: `Authorization: Bearer ${apiKey}` (OpenAI, Perplexity)
- **API Key Header**: `x-api-key: ${apiKey}` (Anthropic)
- **Query Parameter**: `?key=${apiKey}` (Google Gemini)

### Response Format

Different APIs return responses in different formats. Extract the text correctly
in your `call…` helper:
- **OpenAI**: `data.choices[0].message.content`
- **Gemini**: `data.candidates[0].content.parts[0].text`
- **Claude**: `data.content[0].text`
- **Perplexity**: `data.choices[0].message.content`

### Rate Limits and Error Handling

Consider implementing:
- Rate limit handling
- Retry logic
- Timeout configuration
- Specific error messages

## Best Practices

1. **Keep keys server-side**: provider calls and `process.env` reads belong in
   `ai-summary.js`, never in `web/src/`
2. **Keep the interface consistent**: every client service exports
   `generateSummary(bookInfo)` and posts a `provider` value
3. **Add proper error handling**: surface the proxy's `error` message to the user
4. **Document API requirements**: note model names, parameters, etc.
5. **Test thoroughly**: test with various books and edge cases

## Example Providers

See the existing implementations for reference:
- Proxy handlers: `web/netlify/functions/ai-summary.js`
- Client services:
  - `web/src/services/ai/openai.js` - OpenAI ChatGPT
  - `web/src/services/ai/gemini.js` - Google Gemini
  - `web/src/services/ai/claude.js` - Anthropic Claude
  - `web/src/services/ai/perplexity.js` - Perplexity AI
