import { createContext, useContext, useRef, useState, type ReactNode } from 'react';

/** The toast after a move or a cancel (5.5, 6.2): its text and how to take the change back. */
export type UndoOffer = {
  /** Changes with every offer, so the toast restarts its time. */
  key: number;
  /** "Бондар перенесено на", "Запис Бондар скасовано". */
  text: string;
  /** A second, bold line: the new day and time of a move. */
  detail: string | null;
  undo: () => void;
};

type Undo = {
  /** The change "Відмінити" can take back, until the next change or until the toast ends. */
  undoOffer: UndoOffer | null;
  offerUndo: (offer: Omit<UndoOffer, 'key'>) => void;
  dismissUndo: () => void;
};

const UndoContext = createContext<Undo | null>(null);

/** The "Відмінити" offer, apart from the data, so the toast coming and going redraws only what shows it.
 * The data provider inside takes the offer away with every change. */
export const UndoProvider = ({ children }: { children: ReactNode }) => {
  const [undoOffer, setUndoOffer] = useState<UndoOffer | null>(null);
  // Counts every offer, so a new toast always remounts and its 10 s start again.
  const undoCount = useRef(0);
  const undo: Undo = {
    undoOffer,
    offerUndo: (offer) => {
      undoCount.current += 1;
      setUndoOffer({
        ...offer,
        key: undoCount.current,
        undo: () => {
          setUndoOffer(null);
          offer.undo();
        },
      });
    },
    dismissUndo: () => setUndoOffer(null),
  };
  return <UndoContext value={undo}>{children}</UndoContext>;
};

export const useUndo = (): Undo => {
  const value = useContext(UndoContext);
  if (!value) throw new Error('useUndo must be used inside UndoProvider');
  return value;
};
