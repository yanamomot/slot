import { useFocusEffect } from 'expo-router';
import { createContext, useCallback, useContext, useId, useState, type ReactNode } from 'react';

import { barHeightOf, withBar, type BarHeights } from './toastPlacement';

type ReportBar = (id: string, height: number | null) => void;

type ToastArea = {
  /** The bottom bar of the screen in front, 0 without one. */
  barHeight: number;
  /** The toast as last drawn, 0 before the first one. */
  toastHeight: number;
  setToastHeight: (height: number) => void;
};

const ReportBarContext = createContext<ReportBar | null>(null);
const ToastAreaContext = createContext<ToastArea | null>(null);

/** Lets the toast and the screens under it make room for each other. It wraps the navigator, so a
 * `BottomBar` outside it (the crash screen, the reload cover) reports nothing. */
export const ToastAreaProvider = ({ children }: { children: ReactNode }) => {
  const [bars, setBars] = useState<BarHeights>({});
  const [toastHeight, setToastHeight] = useState(0);
  const report = useCallback<ReportBar>((id, height) => setBars((current) => withBar(current, id, height)), []);
  return (
    <ReportBarContext value={report}>
      <ToastAreaContext value={{ barHeight: barHeightOf(bars), toastHeight, setToastHeight }}>
        {children}
      </ToastAreaContext>
    </ReportBarContext>
  );
};

export const useToastArea = (): ToastArea => {
  const area = useContext(ToastAreaContext);
  if (!area) throw new Error('useToastArea needs a ToastAreaProvider above it');
  return area;
};

/** Reports the bar while its screen is in front: the screens under it in the stack stay mounted. */
const FocusedBar = ({ height, report }: { height: number; report: ReportBar }) => {
  const id = useId();
  useFocusEffect(
    useCallback(() => {
      report(id, height);
      return () => report(id, null);
    }, [report, id, height]),
  );
  return null;
};

export const BarReport = ({ height }: { height: number }) => {
  const report = useContext(ReportBarContext);
  return report && <FocusedBar height={height} report={report} />;
};
