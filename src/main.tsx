import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {preloadHumanModels} from './story/HumanModel';

createRoot(document.getElementById('root')!).render(<App />);

// The menu is showing: load Jack and Lena in the background, a moment after the first paint, so the Lobby and the game find them ready.
window.setTimeout(() => void preloadHumanModels(), 500);
