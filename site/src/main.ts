import './styles/index.css';
import { mountGallery } from './gallery';
import { mountHarnessSwitcher } from './harness/switcher';
import { mountInstall } from './install';
import { region } from './shared/regions';
import { createSite } from './shared/site';
import { mountTerminal } from './terminal';

const site = createSite();

mountTerminal(
  {
    screen: region('screen'),
    drawModeToggle: region('draw-mode-toggle'),
    chips: region('chips'),
    blocksNote: region('blocks-note'),
  },
  site,
);
mountHarnessSwitcher(region('harness-switcher'), site);
mountInstall(region('install'), site);
mountGallery(region('gallery'), site);
