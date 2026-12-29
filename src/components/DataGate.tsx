import type { ReactNode } from 'react';
import { useReexamData } from '../context/ReexamDataContext.tsx';
import { Button, Loading, Notice } from './ui.tsx';

/** Shows the pages only once their data is known, otherwise says why not. */
export function DataGate({ children }: { children: ReactNode }) {
  const { ready, error, reload } = useReexamData();

  if (!ready && !error) return <Loading />;
  return (
    <>
      {error && (
        <div className="mx-auto max-w-3xl space-y-3 px-5 pt-6">
          <Notice tone="error">{error}</Notice>
          <Button variant="secondary" onClick={() => void reload()}>
            Încearcă din nou
          </Button>
        </div>
      )}
      {ready && children}
    </>
  );
}
