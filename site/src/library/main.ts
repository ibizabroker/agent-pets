import '../styles/index.css';
import '../shared/pet-well.css';
import './library.css';
import './cards.css';
import { mountBrowse } from './browse';
import { mountGrid } from './grid';
import { queryFromParams } from './query';
import { region } from './regions';
import { problemNote, readCatalog } from './source';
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

const catalog = await readCatalog('./index.json');
if (catalog === null) {
  slot.replaceChildren(problemNote(document));
} else {
  const initial = queryFromParams(new URLSearchParams(location.search), catalog);
  mountBrowse(
    { search: region('search'), chips: region('chips'), results: region('results') },
    catalog,
    initial,
    grid,
  );
}
