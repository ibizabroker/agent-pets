import './styles/index.css';
import { PET_KINDS } from '@agent-pets/core';
import { frameUrl } from './shared/art';

const app = document.querySelector<HTMLElement>('#app');
if (app !== null) {
  for (const kind of PET_KINDS) {
    const img = document.createElement('img');
    img.src = frameUrl(kind, 'walk', 'right', 0);
    img.alt = kind;
    app.append(img);
  }
}
