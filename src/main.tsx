import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const fontsLink = document.getElementById('google-fonts-css') as HTMLLinkElement | null;
if (fontsLink && fontsLink.media !== 'all') {
  fontsLink.media = 'all';
}

createRoot(document.getElementById('root')!).render(<App />);
