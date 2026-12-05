import '../styles/index.css';
import './library.css';
import { parseCatalog } from './catalog';
import { mountControls } from './controls';
import { queryFromParams } from './query';
import { watchStuck } from './stuck';

const at = (name: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(`[data-region="${name}"]`);
  if (element === null) {
    throw new Error(`the library page has no data-region="${name}"`);
  }
  return element;
};

watchStuck(at('search'));

const catalog = parseCatalog(await (await fetch('./index.json')).json());
mountControls(
  { search: at('search'), chips: at('chips'), results: at('results') },
  catalog,
  queryFromParams(new URLSearchParams(location.search), catalog),
  () => {},
);
