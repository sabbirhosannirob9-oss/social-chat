import { mount } from 'svelte';
import App from './App.svelte';
import './styles/theme.css';
import './styles/global.css';

const app = mount(App, {
  target: document.getElementById('app')!,
});

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .catch((error) => {
        console.error('Service Worker registration failed:', error);
      });
  });
}

export default app;
