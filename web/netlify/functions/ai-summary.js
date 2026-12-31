// Netlify Function: AI book-summary proxy.
// Holds all AI provider API keys server-side so they are NEVER bundled into
// the client JS. The browser calls /.netlify/functions/ai-summary with a
// { provider, bookInfo } payload and gets back { summary }.

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const SYSTEM_PROMPT =
  'You are a helpful assistant that creates comprehensive and engaging book summaries. Provide insightful summaries that capture the essence, key themes, and main points of books.';

const createPrompt = (bookInfo) => {
  const authors = Array.isArray(bookInfo.authors)
    ? bookInfo.authors.join(', ')
    : bookInfo.authors || 'Unknown';

  return `Please provide a comprehensive summary of the following book:

Title: ${bookInfo.title}
Author(s): ${authors}
Published: ${bookInfo.publishedDate}
${bookInfo.description ? `Description: ${bookInfo.description}` : ''}

Please include:
1. A brief overview of the book
2. Main themes and key points
3. The book's significance or impact (if known)
4. Who would benefit from reading this book

Keep the summary engaging and informative, around 300-400 words.`;
};

const callPerplexity = async (prompt) => {
  const apiKey = process.env.PERPLEXITY_API_KEY;
  if (!apiKey) throw new Error('PERPLEXITY_API_KEY is not configured');

  const res = await fetch('https://api.perplexity.ai/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'sonar',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
      temperature: 0.7,
      max_tokens: 1000,
    }),
  });
  if (!res.ok) throw new Error(`Perplexity API error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.choices[0].message.content;
};

const callOpenAI = async (prompt) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY is not configured');

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-6-luna',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
      // Luna thinks by default and hidden reasoning uses up the token limit, so turn it off.
      max_completion_tokens: 1000,
      reasoning_effort: 'none',
    }),
  });
  if (!res.ok) throw new Error(`OpenAI API error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.choices[0].message.content;
};

const callClaude = async (prompt) => {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not configured');

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      temperature: 0.7,
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!res.ok) throw new Error(`Anthropic API error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.content[0].text;
};

const callGemini = async (prompt) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not configured');

  const url =
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' +
    apiKey;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.7, maxOutputTokens: 1000 },
    }),
  });
  if (!res.ok) throw new Error(`Gemini API error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.candidates[0].content.parts[0].text;
};

const PROVIDERS = {
  perplexity: callPerplexity,
  openai: callOpenAI,
  claude: callClaude,
  gemini: callGemini,
};

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let provider, bookInfo;
  try {
    ({ provider, bookInfo } = await req.json());
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  if (!provider || !bookInfo || !bookInfo.title) {
    return json({ error: 'Missing provider or bookInfo' }, 400);
  }

  const call = PROVIDERS[provider];
  if (!call) return json({ error: `Unknown provider: ${provider}` }, 400);

  try {
    const summary = await call(createPrompt(bookInfo));
    return json({ summary });
  } catch (err) {
    console.error('ai-summary error:', err);
    return json({ error: err.message || 'Failed to generate summary' }, 500);
  }
};
