import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
// Токены и база — до App: CSS страниц и компонентов должен перекрывать базу.
import './styles/tokens.css';
import './styles/base.css';
import { initTheme } from './logic/theme';
import App from './App';

// Тема применяется до рендера: нет вспышки светлого фона при перезагрузке.
initTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
