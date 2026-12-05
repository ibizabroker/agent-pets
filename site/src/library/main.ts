import '../styles/index.css';
import '../shared/pet-well.css';
import './library.css';
import './cards.css';
import { parseCatalog } from './catalog';
import { mountControls } from './controls';
import { mountGrid } from './grid';
import { arrange, queryFromParams } from './query';
import { watchStuck } from './stuck';

const at = (name: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(`[data-region="${name}"]`);
  if (element === null) {
    throw new Error(`the library page has no data-region="${name}"`);
  }
  return element;
};

watchStuck(at('search'));

const slot = at('grid');
const style = getComputedStyle(slot);
const grid = mountGrid(slot, {
  size: {
    width: parseFloat(style.getPropertyValue('--term-col')),
    height: parseFloat(style.getPropertyValue('--term-row')),
  },
});

const catalog = parseCatalog(await (await fetch('./index.json')).json());
const initial = queryFromParams(new URLSearchParams(location.search), catalog);
const results = arrange(catalog.pets, initial);
grid.render(results.layout === 'flat' ? results.pets : []);
mountControls(
  { search: at('search'), chips: at('chips'), results: at('results') },
  catalog,
  initial,
  () => {},
);
