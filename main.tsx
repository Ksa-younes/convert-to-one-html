import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { storage } from './services/storage';
import { initPWA } from './services/pwa';

const rootElement = document.getElementById('root')!;
const root = createRoot(rootElement);

// Initialize offline PWA support and automatic update checks
initPWA();

storage.init().finally(() => {
  root.render(<App />);
});
