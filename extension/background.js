const PROXY_SERVER_URL = 'https://server-ochre-psi-26.vercel.app/summarize';

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'summarize') {
    summarizePage(request.data)
      .then(response => sendResponse({ success: true, data: response }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true; // Keep message channel open for async response
  }
});

async function summarizePage(data) {
  try {
    const response = await fetch(PROXY_SERVER_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Server error occurred');
    }

    return await response.json();
  } catch (error) {
    console.error('Fetch error:', error);
    throw new Error('Could not connect to the TeoSummarize cloud server.');
  }
}
