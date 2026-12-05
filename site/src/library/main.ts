import '../styles/index.css';
import '../shared/pet-well.css';
import './library.css';
import './cards.css';
import { mountGrid } from './grid';
import { region } from './regions';
import { readCatalog } from './source';
import { startLibrary } from './start';
import { watchStuck } from './stuck';

watchStuck(region('search'));

const slot = region('grid');
const style = getComputedStyle(slot);
const grid = mountGrid(slot, {
  size: {
    width: parseFloat(style.getPropertyValue('--term-col')),
    height: parseFloat(style.getPropertyValue('--term-row')),
  },
});

await startLibrary(
  { search: region('search'), chips: region('chips'), results: region('results'), grid: slot },
  grid,
  () => readCatalog('./index.json'),
);
