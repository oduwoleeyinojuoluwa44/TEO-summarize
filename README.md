# TeoSummarize Chrome Extension

A sleek, premium Chrome extension that summarizes any webpage instantly using Gemini AI.

## Features
- **One-click Summarization:** Extract and summarize the main content of any webpage.
- **Structured Output:** Get bullet-point summaries, key insights, and estimated reading time.
- **Smart Highlighting:** Automatically highlights the most important paragraphs in-page based on AI insights.
- **Cloud Powered:** Hosted on Vercel for high availability and zero local setup.
- **Caching:** Saves summaries locally to prevent redundant API calls.
- **Secure Architecture:** Your Gemini API key is managed securely in the cloud, never exposed to the browser.

## Project Structure
```
AI-Page-Summarizer/
├── extension/          # Chrome Extension (Manifest V3)
│   ├── manifest.json
│   ├── popup.html
│   ├── popup.js
│   ├── background.js
│   └── content.js
└── server/             # Node.js Proxy Server (Deployed to Vercel)
    ├── server.js
    ├── vercel.json
    └── package.json
```

## Setup Instructions

### 1. Backend (Already Deployed)
The proxy server is currently hosted at `https://server-ochre-psi-26.vercel.app`. No local server setup is required to use the extension.

### 2. Chrome Extension Installation
1. Open Google Chrome and go to `chrome://extensions/`.
2. Enable **Developer mode** (toggle in the top right).
3. Click **Load unpacked**.
4. Select the `AI-Page-Summarizer/extension` folder.
5. Pin the extension to your toolbar.

## Architecture & Security Decisions

### Vercel Cloud Proxy
We moved the proxy server to Vercel to provide a seamless user experience. 
- **Secret Protection:** The Gemini API key is stored as a Vercel Environment Variable.
- **Scalability:** Handles requests efficiently without needing a local Node.js process running on your machine.
- **Performance:** Direct communication between the extension and Vercel reduces latency.

### Content Extraction & Highlighting
- **Heuristic Extraction:** Identifies main article content while stripping noise (ads, sidebars).
- **Interactive Highlights:** Uses AI insights to dynamically apply CSS highlights to the webpage, helping you find key information faster.

## License
MIT
