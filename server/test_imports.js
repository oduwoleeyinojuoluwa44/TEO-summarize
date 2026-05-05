try {
  console.log('Testing imports...');
  require('express');
  console.log('express loaded');
  require('cors');
  console.log('cors loaded');
  require('dotenv');
  console.log('dotenv loaded');
  require('@google/generative-ai');
  console.log('google-generative-ai loaded');
} catch (e) {
  console.error('Import failed:', e.message);
}
