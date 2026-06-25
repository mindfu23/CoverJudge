// Netlify Function: Google Vision OCR proxy.
// Keeps GOOGLE_VISION_API_KEY server-side. The browser POSTs { imageBase64 }
// and gets back { text }.

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let imageBase64;
  try {
    ({ imageBase64 } = await req.json());
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }
  if (!imageBase64) return json({ error: 'Missing imageBase64' }, 400);

  const apiKey = process.env.GOOGLE_VISION_API_KEY;
  if (!apiKey) return json({ error: 'GOOGLE_VISION_API_KEY is not configured' }, 500);

  try {
    const res = await fetch(
      `https://vision.googleapis.com/v1/images:annotate?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requests: [
            {
              image: { content: imageBase64 },
              features: [{ type: 'TEXT_DETECTION', maxResults: 1 }],
            },
          ],
        }),
      }
    );
    if (!res.ok) throw new Error(`Vision API error ${res.status}: ${await res.text()}`);
    const data = await res.json();
    const text = data.responses?.[0]?.textAnnotations?.[0]?.description || '';
    return json({ text });
  } catch (err) {
    console.error('ocr error:', err);
    return json({ error: err.message || 'Failed to extract text from image' }, 500);
  }
};
