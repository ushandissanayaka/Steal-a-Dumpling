import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { bloxity } from './bloxity/bloxity.js';
import './index.css';
import { startMagnify } from './ui/magnify.js';

// Boxity: init once on boot and subscribe before anything else (see docs.bloxity.io "handshake").
bloxity.init();
// popups sized to the screen, and kept inside it
startMagnify();

createRoot(document.getElementById('root')).render(<App />);
