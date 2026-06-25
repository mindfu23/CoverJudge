import axios from 'axios';

const ENDPOINT = '/.netlify/functions/google-books';

/**
 * Search for books using Google Books (via server-side proxy).
 * The optional API key never touches the browser — it lives in the Netlify Function.
 * @param {string} query - Search query (title, author, ISBN, etc.)
 * @returns {Promise<Object|null>} Formatted book information, or null when no match
 */
export const searchBooks = async (query) => {
  try {
    const response = await axios.get(ENDPOINT, { params: { q: query } });
    return response.data.book || null;
  } catch (error) {
    console.error('Error fetching from Google Books API:', error);
    const message =
      error.response?.data?.error || 'Failed to fetch book information from Google Books';
    throw new Error(message);
  }
};

/**
 * Get book by ISBN
 * @param {string} isbn - ISBN number
 * @returns {Promise<Object|null>} Book information
 */
export const getBookByISBN = async (isbn) => {
  return searchBooks(`isbn:${isbn}`);
};

export default {
  searchBooks,
  getBookByISBN
};
