import { createPetRuntime, type PetRuntime } from '@agent-pets/core';
import { nodeIO, nodeLibrary } from '@agent-pets/core/node';
import { CONFIG_DIR_NAME, type ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { getCapabilities } from '@earendil-works/pi-tui';
import { watchActivity } from './activity';
import { ART_DIR } from './art';
import { registerPet, showUsageHints } from './pet';
import { pictureBank } from './pictures';
import { mountStrip } from './strip';
import { SURFACE } from './surface';

export default function (pi: ExtensionAPI) {
  let runtime: PetRuntime | undefined;
  let stop: (() => void) | undefined;

  registerPet(pi, () => runtime);
  watchActivity(pi, () => runtime);

  pi.on('session_start', async (_event, ctx) => {
    if (ctx.mode !== 'tui') {
      return;
    }
    showUsageHints(ctx.ui);
    const library = nodeLibrary();
    const pets = createPetRuntime(
      { ...nodeIO(CONFIG_DIR_NAME === '.omp' ? 'omp' : 'pi'), library },
      SURFACE,
    );
    await pets.start();
    runtime = pets;
    const pictures =
      getCapabilities().images === 'kitty' && process.env.AGENT_PETS_DRAW !== 'block'
        ? pictureBank(ART_DIR, library.sheet)
        : undefined;
    stop = mountStrip(ctx.ui, pets, pictures);
  });

  pi.on('session_shutdown', () => {
    stop?.();
    stop = undefined;
    runtime = undefined;
  });
}
