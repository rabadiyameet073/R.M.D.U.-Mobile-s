import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { installRouter } from './lib/router';
import { registerMediaServiceWorker, warmMediaAssets } from './lib/mediaPreloader';
import { prefetchApi } from './lib/useApi';
import './styles/tailwind.css';
import './styles/global.css';
import './styles/pages/home.css';
import './styles/pages/budget-killer.css';
import './styles/pages/gaming-guru.css';
import './styles/pages/camera-champ.css';
import './styles/pages/battery-boss.css';
import './styles/pages/goat.css';
import './styles/pages/dynamic.css';

// Must run before the first render: it rewrites a legacy `#/path` address so the
// app reads the intended route on boot.
installRouter();

// Start the homepage's critical API reads and hero media warmup immediately,
// before React parses and mounts the component tree.
if (window.location.pathname === '/') {
  prefetchApi('/site/home');
  prefetchApi('/devices', { params: { sort: 'featured', page: 1, page_size: 12 } });
  warmMediaAssets([], {
    priorityVideos: ['/media/bgv5.mp4'],
    extraImages: ['/media/logo.png', '/media/logo_2_bg_fornav.png'],
  });
}

registerMediaServiceWorker();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
