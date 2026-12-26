import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

// Cegah menu klik-kanan / long-press bawaan di layar sentuh IFP
window.addEventListener('contextmenu', (e) => e.preventDefault());

createRoot(document.getElementById('root')).render(<App />);
