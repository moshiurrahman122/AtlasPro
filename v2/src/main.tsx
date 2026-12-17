import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/anek-latin/latin-400.css';
import '@fontsource/anek-latin/latin-500.css';
import '@fontsource/anek-latin/latin-600.css';
import './v2.css';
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
