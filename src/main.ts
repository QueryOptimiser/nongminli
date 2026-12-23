import { registerServiceWorker } from './pwa';
import { startApp } from './ui';

const app = startApp(document.getElementById('app')!);
registerServiceWorker(app.saveForReload);
