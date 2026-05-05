// Heuristic content extraction
function extractContent() {
  const title = document.title;
  const url = window.location.href;

  // Try to find the main content
  // Common selectors for article content
  const selectors = [
    'article',
    'main',
    '.main-content',
    '#main-content',
    '.post-content',
    '.entry-content',
    '.article-body'
  ];

  let mainElement = null;
  for (const selector of selectors) {
    mainElement = document.querySelector(selector);
    if (mainElement) break;
  }

  // Fallback: If no common article element, look for the container with the most paragraphs
  if (!mainElement) {
    const paragraphs = document.querySelectorAll('p');
    const parentCounts = new Map();

    paragraphs.forEach(p => {
      const parent = p.parentElement;
      if (parent) {
        parentCounts.set(parent, (parentCounts.get(parent) || 0) + 1);
      }
    });

    let maxCount = 0;
    parentCounts.forEach((count, element) => {
      if (count > maxCount) {
        maxCount = count;
        mainElement = element;
      }
    });
  }

  // If still nothing, fallback to body
  const target = mainElement || document.body;
  
  // Clone to avoid modifying the actual page
  const clone = target.cloneNode(true);
  
  // Remove scripts, styles, nav, and other noise
  const noiseSelectors = ['script', 'style', 'nav', 'header', 'footer', 'aside', '.ads', '.sidebar', '.comments'];
  noiseSelectors.forEach(s => {
    clone.querySelectorAll(s).forEach(el => el.remove());
  });

  const text = clone.innerText.trim();
  
  return {
    title,
    url,
    text: text.substring(0, 50000) // Sanity limit for extraction
  };
}

// Listen for messages from the popup or background
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'extractContent') {
    sendResponse(extractContent());
  } else if (request.action === 'highlightKeyPoints') {
    if (request.enabled) {
      applyHighlights(request.insights);
    } else {
      removeHighlights();
    }
    sendResponse({ success: true });
  }
});

function applyHighlights(insights) {
  removeHighlights(); // Clear old ones first

  if (!insights || insights.length === 0) {
    // Fallback: Highlight first sentence of each main paragraph if no insights
    const paragraphs = document.querySelectorAll('p');
    paragraphs.forEach((p, index) => {
      if (index < 5 && p.innerText.length > 50) {
        p.style.backgroundColor = 'rgba(20, 220, 180, 0.15)';
        p.style.borderLeft = '3px solid #14dcb4';
        p.style.paddingLeft = '10px';
        p.classList.add('teo-highlight');
      }
    });
    return;
  }

  // Smart highlighting based on insights
  const paragraphs = document.querySelectorAll('p');
  const keywords = insights.flatMap(i => i.toLowerCase().split(/\W+/)).filter(w => w.length > 4);
  
  paragraphs.forEach(p => {
    const text = p.innerText.toLowerCase();
    const matchCount = keywords.filter(k => text.includes(k)).length;
    
    // If paragraph contains multiple key words from the insights, highlight it
    if (matchCount >= 3 || (text.length > 100 && matchCount >= 2)) {
      p.style.backgroundColor = 'rgba(20, 220, 180, 0.15)';
      p.style.borderLeft = '4px solid #14dcb4';
      p.style.paddingLeft = '10px';
      p.style.transition = 'all 0.3s ease';
      p.classList.add('teo-highlight');
    }
  });
}

function removeHighlights() {
  const highlighted = document.querySelectorAll('.teo-highlight');
  highlighted.forEach(el => {
    el.style.backgroundColor = '';
    el.style.borderLeft = '';
    el.style.paddingLeft = '';
    el.classList.remove('teo-highlight');
  });
}
