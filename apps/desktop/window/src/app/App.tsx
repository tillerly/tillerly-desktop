import { useView } from './use-view';
import { ConfirmScreen } from '@/confirmations/ConfirmScreen';

// The window of a Machine confirmation (D160), the application's own: nothing until what it shows is
// known. Everything else of the machine is on Settings › This machine (D206).
export const App = () => {
  const view = useView();
  if (view === null) {
    return null;
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-6 py-6">
      <ConfirmScreen view={view} />
    </main>
  );
};
