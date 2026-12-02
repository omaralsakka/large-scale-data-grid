import { useEffect } from "react";
import { CustomerGrid } from "./components/CustomerGrid";
import { Toolbar } from "./components/Toolbar";
import { useGridStore } from "./store/useGridStore";

/** The whole app: the toolbar and the table, centred at 80% of the width and 60% of the height. */
export const GridPage = () => {
  useEffect(() => {
    const { start, stop } = useGridStore.getState();
    start();
    return stop;
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-page py-6">
      <div className="flex w-[80vw] flex-col gap-2">
        <Toolbar />
        <CustomerGrid />
      </div>
    </main>
  );
};
