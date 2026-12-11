import { useCallback, useRef, useState } from 'react';
import type { ExamDocument } from '../types';

interface HistoryState {
  past: ExamDocument[];
  present: ExamDocument;
  future: ExamDocument[];
}

const HISTORY_LIMIT = 80;

export function useDocumentHistory(initial: ExamDocument) {
  const [state, setState] = useState<HistoryState>({
    past: [],
    present: initial,
    future: [],
  });
  const ref = useRef(state);
  ref.current = state;

  const update = useCallback((recipe: (doc: ExamDocument) => ExamDocument) => {
    setState((current) => {
      const next = recipe(current.present);
      if (next === current.present) return current;
      const past = [...current.past, current.present].slice(-HISTORY_LIMIT);
      return { past, present: next, future: [] };
    });
  }, []);

  const preview = useCallback((recipe: (doc: ExamDocument) => ExamDocument) => {
    setState((current) => ({ ...current, present: recipe(current.present) }));
  }, []);

  const commitWithBase = useCallback((base: ExamDocument, final: ExamDocument) => {
    if (base === final) return;
    setState((current) => ({
      past: [...current.past, base].slice(-HISTORY_LIMIT),
      present: final,
      future: [],
    }));
  }, []);

  const undo = useCallback(() => {
    setState((current) => {
      if (!current.past.length) return current;
      const previous = current.past[current.past.length - 1];
      return {
        past: current.past.slice(0, -1),
        present: previous,
        future: [current.present, ...current.future].slice(0, HISTORY_LIMIT),
      };
    });
  }, []);

  const redo = useCallback(() => {
    setState((current) => {
      if (!current.future.length) return current;
      const next = current.future[0];
      return {
        past: [...current.past, current.present].slice(-HISTORY_LIMIT),
        present: next,
        future: current.future.slice(1),
      };
    });
  }, []);

  return {
    doc: state.present,
    docRef: ref,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    update,
    preview,
    commitWithBase,
    undo,
    redo,
  };
}
