import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './platform/styles/platform.css';

// Register Service Worker for PWA installation & offline asset caching
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // ignore if blocked in private browsing
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
