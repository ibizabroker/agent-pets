import type { TuiPluginApi } from '@kilocode/plugin/tui';
import { createPetMenu, type Screen } from './flow';

export const openPetMenu = (
  ui: TuiPluginApi['ui'],
  choicesFor: (verb: string) => readonly string[],
  pet: (input: string) => void,
): void => {
  const render = (screen: Screen) =>
    screen.kind === 'prompt' ? (
      <ui.DialogPrompt
        title={screen.title}
        placeholder={screen.placeholder}
        onConfirm={screen.confirm}
        onCancel={screen.cancel}
      />
    ) : (
      <ui.DialogSelect
        title={screen.title}
        options={screen.options.map((option) => ({ ...option }))}
        onSelect={(option) => screen.pick(option.value)}
      />
    );

  createPetMenu({
    choicesFor,
    pet,
    sleep: (ms) => new Promise<void>((done) => setTimeout(done, ms)),
    notify: (message) => ui.toast({ message, variant: 'info' }),
    clear: () => ui.dialog.clear(),
    show: (screen, onClose) => ui.dialog.replace(() => render(screen), onClose),
  }).open();
};
