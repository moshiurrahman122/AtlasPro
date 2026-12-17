import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-ext-400.css';
import '@fontsource/inter/latin-ext-500.css';
import '@fontsource/inter/latin-ext-600.css';
import './index.css';
import App from './App.tsx';

// While the window is being resized, switch off slide/fade transitions so panels
// (like the phone menu drawer) do not animate across the screen when a breakpoint is crossed.
let resizeTimer: number | undefined;
window.addEventListener("resize", () => {
  document.documentElement.classList.add("is-resizing");
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => document.documentElement.classList.remove("is-resizing"), 250);
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
