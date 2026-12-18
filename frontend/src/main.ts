import './styles/main.css';
import { createControllerView } from './ui/controllerView';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) {
  throw new Error('PocketCraft: #app root element is missing');
}

app.append(createControllerView().element);
