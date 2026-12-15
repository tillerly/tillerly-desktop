import { useView } from './use-view';
import { SCREENS } from './screens';

// The Runner app's window: nothing until the first view, then its screen.
export const App = () => {
  const view = useView();
  if (view === null) {
    return null;
  }
  const Screen = SCREENS[view.screen];
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-6 py-6">
      <Screen view={view} />
    </main>
  );
};
