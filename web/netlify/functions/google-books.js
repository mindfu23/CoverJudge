// Netlify Function: Google Books proxy.
// Keeps the optional GOOGLE_BOOKS_API_KEY server-side. The browser GETs
// /.netlify/functions/google-books?q=<query> and gets back { book } (formatted)
// or { book: null } when there are no matches.

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const formatBookData = (book) => {
  const volumeInfo = book.volumeInfo || {};
  return {
    id: book.id,
    title: volumeInfo.title || 'Unknown Title',
    authors: volumeInfo.authors || ['Unknown Author'],
    description: volumeInfo.description || 'No description available',
    publishedDate: volumeInfo.publishedDate || 'Unknown',
    publisher: volumeInfo.publisher || 'Unknown',
    pageCount: volumeInfo.pageCount || 0,
    categories: volumeInfo.categories || [],
    imageUrl:
      volumeInfo.imageLinks?.thumbnail ||
      volumeInfo.imageLinks?.smallThumbnail ||
      null,
    language: volumeInfo.language || 'en',
    isbn:
      volumeInfo.industryIdentifiers?.find((id) => id.type === 'ISBN_13')
        ?.identifier ||
      volumeInfo.industryIdentifiers?.find((id) => id.type === 'ISBN_10')
        ?.identifier ||
      null,
    previewLink: volumeInfo.previewLink || null,
    source: 'Google Books',
  };
};

export default async (req) => {
  const query = new URL(req.url).searchParams.get('q');
  if (!query) return json({ error: 'Missing q parameter' }, 400);

  const params = new URLSearchParams({ q: query, maxResults: '5' });
  const apiKey = process.env.GOOGLE_BOOKS_API_KEY;
  if (apiKey) params.set('key', apiKey);

  try {
    const res = await fetch(
      `https://www.googleapis.com/books/v1/volumes?${params}`
    );
    if (!res.ok) throw new Error(`Google Books API error ${res.status}`);
    const data = await res.json();
    if (data.items && data.items.length > 0) {
      return json({ book: formatBookData(data.items[0]) });
    }
    return json({ book: null });
  } catch (err) {
    console.error('google-books error:', err);
    return json({ error: err.message || 'Failed to fetch book information' }, 500);
  }
};
