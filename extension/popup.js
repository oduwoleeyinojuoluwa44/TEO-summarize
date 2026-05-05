document.addEventListener('DOMContentLoaded', () => {
  let loading = false;
  const sumBtn = document.getElementById('sumBtn');
  const resetBtn = document.getElementById('resetBtn');
  const toggle1 = document.getElementById('toggle1');
  const toggle2 = document.getElementById('toggle2');
  const currentUrlText = document.getElementById('currentUrl');
  const outputText = document.getElementById('outputText');
  const outputLines = document.querySelectorAll('.ext-output-line');

  // Initial setup: get current tab URL
  if (typeof chrome !== 'undefined' && chrome.tabs) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0] && tabs[0].url) {
        try {
          const url = new URL(tabs[0].url);
          currentUrlText.textContent = url.hostname + (url.pathname !== '/' ? url.pathname : '');
          
          // Check for cached summary
          const cacheKey = `summary_${tabs[0].url}`;
          chrome.storage.local.get([cacheKey], (result) => {
            if (result[cacheKey]) {
              displaySummaryResult(result[cacheKey]);
            }
          });
        } catch (e) {
          currentUrlText.textContent = tabs[0].url;
        }
      }
    });
  }

  function displaySummaryResult(data) {
    outputLines.forEach(l => (l.style.display = 'none'));
    
    // Format the JSON data into a readable string
    let htmlContent = `<strong>Summary:</strong>`;
    if (data.summary && Array.isArray(data.summary)) {
       htmlContent += `<ul>${data.summary.map(s => `<li>${s}</li>`).join('')}</ul>`;
    } else if (typeof data.summary === 'string') {
       htmlContent += `<p>${data.summary}</p>`;
    }

    if (data.keyInsights && Array.isArray(data.keyInsights)) {
       htmlContent += `<strong>Key Insights:</strong><ul>${data.keyInsights.map(i => `<li>${i}</li>`).join('')}</ul>`;
    }
    
    if (data.estimatedReadingTime) {
       htmlContent += `<br><em>Estimated Reading Time: ${data.estimatedReadingTime}</em>`;
    }

    outputText.innerHTML = htmlContent;
    outputText.classList.add('visible');
    
    sumBtn.classList.remove('loading');
    sumBtn.classList.add('done');
    sumBtn.innerHTML = 'Summarized ✓';
    loading = false;

    // If highlight toggle is already ON, trigger highlighting with the new data
    if (toggle1.classList.contains('on')) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          chrome.tabs.sendMessage(tabs[0].id, { 
            action: 'highlightKeyPoints', 
            enabled: true,
            insights: data.keyInsights || []
          });
        }
      });
    }
  }

  sumBtn.addEventListener('click', async () => {
    if (loading) return;
    
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (tab.url.startsWith('chrome://') || tab.url.startsWith('edge://') || tab.url.includes('chrome.google.com/webstore')) {
      handleError('Restricted Page: Extensions cannot summarize browser settings or the Web Store.');
      return;
    }

    loading = true;
    sumBtn.classList.add('loading');
    sumBtn.innerHTML = '<span class="spinner"></span>Analyzing...';
    outputText.classList.remove('visible');
    outputLines.forEach(l => (l.style.display = 'block'));

    try {
      // 1. Try to communicate with content script
      chrome.tabs.sendMessage(tab.id, { action: 'extractContent' }, async (pageData) => {
        if (chrome.runtime.lastError) {
          console.log('Content script not detected, attempting injection...');
          try {
            await chrome.scripting.executeScript({
              target: { tabId: tab.id },
              files: ['content.js']
            });
            
            // Try again after injection
            chrome.tabs.sendMessage(tab.id, { action: 'extractContent' }, (newPageData) => {
              if (chrome.runtime.lastError) {
                handleError('Could not communicate with the page. Please refresh the tab and try again.');
              } else {
                performSummarization(newPageData, tab);
              }
            });
          } catch (injectError) {
            handleError('Failed to access page content: ' + injectError.message);
          }
          return;
        }
        performSummarization(pageData, tab);
      });
    } catch (err) {
      handleError(err.message);
    }
  });

  async function performSummarization(pageData, tab) {
    if (!pageData || !pageData.text) {
      handleError('Could not find enough text on this page to summarize.');
      return;
    }

    const VERCEL_URL = 'https://server-ochre-psi-26.vercel.app/summarize';

    // Try direct fetch to live Vercel server
    try {
      const response = await fetch(VERCEL_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pageData)
      });

      if (response.ok) {
        const resultData = await response.json();
        const cacheKey = `summary_${tab.url}`;
        chrome.storage.local.set({ [cacheKey]: resultData });
        displaySummaryResult(resultData);
        return;
      }
    } catch (e) {
      console.log('Direct fetch to Vercel failed, falling back to background worker...');
    }

    // Fallback to background script messaging
    chrome.runtime.sendMessage({ action: 'summarize', data: pageData }, (response) => {
      if (chrome.runtime.lastError) {
        handleError('Communication error: ' + chrome.runtime.lastError.message);
        return;
      }
      if (response && response.success) {
        const cacheKey = `summary_${tab.url}`;
        chrome.storage.local.set({ [cacheKey]: response.data });
        displaySummaryResult(response.data);
      } else {
        handleError(response?.error || 'The AI service is currently unavailable.');
      }
    });
  }

  function handleError(msg) {
    outputLines.forEach(l => (l.style.display = 'none'));
    outputText.innerHTML = `<span style="color: #ff6b6b; font-size: 11px;">${msg}</span>`;
    outputText.classList.add('visible');
    
    sumBtn.classList.remove('loading');
    sumBtn.innerHTML = 'Summarize page';
    loading = false;
  }

  resetBtn.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      const cacheKey = `summary_${tab.url}`;
      chrome.storage.local.remove([cacheKey]);
    }
    
    sumBtn.innerHTML = 'Summarize page';
    sumBtn.className = 'ext-btn-primary';
    outputText.classList.remove('visible');
    outputLines.forEach(l => (l.style.display = 'block'));
    loading = false;
  });

  toggle1.addEventListener('click', async () => {
    toggle1.classList.toggle('on');
    const isEnabled = toggle1.classList.contains('on');
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (tab) {
      // Try to get cached insights to pass to the highlighter
      const cacheKey = `summary_${tab.url}`;
      chrome.storage.local.get([cacheKey], (result) => {
        const insights = result[cacheKey]?.keyInsights || [];
        chrome.tabs.sendMessage(tab.id, { 
          action: 'highlightKeyPoints', 
          enabled: isEnabled,
          insights: insights
        });
      });
    }
  });

  if (toggle2) {
    toggle2.addEventListener('click', () => {
      toggle2.classList.toggle('on');
    });
  }
});
