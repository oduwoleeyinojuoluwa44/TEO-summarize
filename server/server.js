console.log('Server process starting...');

const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const path = require('path');

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception thrown:', err);
  if (process.env.NODE_ENV !== 'production') process.exit(1);
});

// Load .env only in local development
if (process.env.NODE_ENV !== 'production') {
  dotenv.config({ path: path.join(__dirname, '.env') });
}

if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'your_gemini_api_key_here') {
  if (process.env.NODE_ENV !== 'production') {
    console.error('CRITICAL ERROR: GEMINI_API_KEY is not set in .env file.');
    process.exit(1);
  }
}

const app = express();
const port = process.env.PORT || 3005;

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '10mb' }));

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Health check route
app.get('/', (req, res) => {
  res.send('TeoSummarize Proxy Server is running!');
});

app.post('/summarize', async (req, res) => {
  const { text, url, title } = req.body;

  if (!text) {
    return res.status(400).json({ error: 'No text provided for summarization.' });
  }

  try {
    const prompt = `
      Summarize the following article content from the page titled "${title}" (URL: ${url}).
      
      Return a JSON object with:
      - summary: A 3-5 bullet point summary of the main content.
      - keyInsights: A list of 2-3 key insights or takeaways.
      - estimatedReadingTime: The estimated reading time in minutes for the original content.

      Article Content:
      ${text.substring(0, 10000)}
    `;

    const generationConfig = {
      responseMimeType: "application/json",
    };

    let result;
    const modelsToTry = ["gemini-2.5-flash", "gemini-1.5-flash", "gemini-pro"];
    let lastError;

    for (const modelName of modelsToTry) {
      try {
        console.log(`Attempting with model: ${modelName}`);
        const model = genAI.getGenerativeModel({ 
          model: modelName,
          generationConfig 
        });
        result = await model.generateContent(prompt);
        if (result) break;
      } catch (e) {
        console.warn(`${modelName} failed: ${e.message}`);
        lastError = e;
      }
    }

    if (!result) throw lastError;

    const response = await result.response;
    const responseText = response.text();
    res.json(JSON.parse(responseText));

  } catch (error) {
    console.error('Error during summarization:', error);
    res.status(500).json({ error: 'An error occurred while generating the summary.' });
  }
});

// Local listener
if (process.env.NODE_ENV !== 'production') {
  const server = app.listen(port, () => {
    console.log(`Proxy server listening at http://localhost:${port}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Error: Port ${port} is already in use.`);
      process.exit(1);
    } else {
      console.error('Server error:', err);
    }
  });
}

module.exports = app;
