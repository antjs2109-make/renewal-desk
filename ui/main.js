/** Browser entry: wires the app to the Forge bridge. */
import { invoke } from '@forge/bridge';
import { createApp } from './app.js';

const root = document.getElementById('root');
const app = createApp({ root, invoke });
app.start();
