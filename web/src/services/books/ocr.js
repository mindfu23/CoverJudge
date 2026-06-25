import axios from 'axios';

const ENDPOINT = '/.netlify/functions/ocr';

/**
 * Extract text from an image using Google Vision OCR (via server-side proxy).
 * The API key never touches the browser — it lives in the Netlify Function.
 * @param {string} imageBase64 - Base64 encoded image
 * @returns {Promise<string>} Extracted text
 */
export const extractTextFromImage = async (imageBase64) => {
  try {
    const response = await axios.post(ENDPOINT, { imageBase64 });
    return response.data.text || '';
  } catch (error) {
    console.error('Error performing OCR:', error);
    const message =
      error.response?.data?.error || 'Failed to extract text from image';
    throw new Error(message);
  }
};

/**
 * Process image file and convert to base64
 * @param {File} file - Image file
 * @returns {Promise<string>} Base64 encoded image (without data URL prefix)
 */
export const processImageFile = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      // Remove the data URL prefix (e.g., "data:image/jpeg;base64,")
      const base64 = e.target.result.split(',')[1];
      resolve(base64);
    };

    reader.onerror = (error) => {
      reject(error);
    };

    reader.readAsDataURL(file);
  });
};

/**
 * Extract book title and author from OCR text
 * This is a simple heuristic-based approach
 * @param {string} text - OCR extracted text
 * @returns {Object} Extracted title and author
 */
export const parseBookInfo = (text) => {
  const lines = text.split('\n').filter(line => line.trim().length > 0);

  // Simple heuristic: first few lines are usually title, then author
  const title = lines[0] || '';
  const author = lines.find(line =>
    line.toLowerCase().includes('by ') ||
    line.match(/^[A-Z][a-z]+ [A-Z][a-z]+/)
  ) || lines[1] || '';

  return {
    title: title.replace(/^by\s+/i, '').trim(),
    author: author.replace(/^by\s+/i, '').trim()
  };
};

export default {
  extractTextFromImage,
  processImageFile,
  parseBookInfo
};
