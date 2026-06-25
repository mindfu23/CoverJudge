import axios from 'axios';

const ENDPOINT = '/.netlify/functions/ai-summary';

/**
 * Generate a book summary using Perplexity AI (via server-side proxy).
 * The API key never touches the browser — it lives in the Netlify Function.
 * @param {Object} bookInfo - Book information object
 * @returns {Promise<string>} Generated summary
 */
export const generateSummary = async (bookInfo) => {
  try {
    const response = await axios.post(ENDPOINT, { provider: 'perplexity', bookInfo });
    return response.data.summary;
  } catch (error) {
    console.error('Error generating summary with Perplexity:', error);
    const message =
      error.response?.data?.error || 'Failed to generate summary using Perplexity AI';
    throw new Error(message);
  }
};

export default {
  generateSummary,
};
