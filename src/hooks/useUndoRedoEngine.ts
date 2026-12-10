import { useState, useRef, useCallback, useEffect } from 'react';

export interface UndoRedoSnapshot {
  text: string;
  cursorStart: number;
  cursorEnd: number;
  scrollTop: number;
  source: 'user' | 'ai' | 'format' | 'initial';
  timestamp: number;
}

interface UseUndoRedoEngineOptions {
  initialText: string;
  onContentChange: (newText: string) => void;
  maxHistory?: number;
  debounceMs?: number;
}

export function useUndoRedoEngine({
  initialText,
  onContentChange,
  maxHistory = 150,
  debounceMs = 400,
}: UseUndoRedoEngineOptions) {
  const [content, setContentState] = useState<string>(initialText);
  const [canUndo, setCanUndo] = useState<boolean>(false);
  const [canRedo, setCanRedo] = useState<boolean>(false);

  const undoStackRef = useRef<UndoRedoSnapshot[]>([]);
  const redoStackRef = useRef<UndoRedoSnapshot[]>([]);
  const activeSnapshotRef = useRef<UndoRedoSnapshot>({
    text: initialText,
    cursorStart: 0,
    cursorEnd: 0,
    scrollTop: 0,
    source: 'initial',
    timestamp: Date.now(),
  });

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingSessionRef = useRef<boolean>(false);

  const updateFlags = useCallback(() => {
    setCanUndo(undoStackRef.current.length > 0);
    setCanRedo(redoStackRef.current.length > 0);
  }, []);

  // Flush pending typing snapshot into undo stack
  const flushPendingDebounce = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (isTypingSessionRef.current) {
      isTypingSessionRef.current = false;
    }
  }, []);

  // Reset engine when switching files
  const resetEngine = useCallback((newText: string) => {
    flushPendingDebounce();
    undoStackRef.current = [];
    redoStackRef.current = [];
    activeSnapshotRef.current = {
      text: newText,
      cursorStart: 0,
      cursorEnd: 0,
      scrollTop: 0,
      source: 'initial',
      timestamp: Date.now(),
    };
    setContentState(newText);
    updateFlags();
  }, [flushPendingDebounce, updateFlags]);

  // Capture current state snapshot
  const getCurrentSnapshot = useCallback((
    overrideText?: string,
    el?: HTMLTextAreaElement | null,
    source: UndoRedoSnapshot['source'] = 'user'
  ): UndoRedoSnapshot => {
    return {
      text: overrideText !== undefined ? overrideText : content,
      cursorStart: el ? el.selectionStart : activeSnapshotRef.current.cursorStart,
      cursorEnd: el ? el.selectionEnd : activeSnapshotRef.current.cursorEnd,
      scrollTop: el ? el.scrollTop : activeSnapshotRef.current.scrollTop,
      source,
      timestamp: Date.now(),
    };
  }, [content]);

  // Push an explicit atomic snapshot before/after non-typing mutations (AI, formatting, paste/cut)
  const pushAtomicMutation = useCallback((
    newText: string,
    el: HTMLTextAreaElement | null,
    source: 'ai' | 'format' | 'user',
    newCursorStart?: number,
    newCursorEnd?: number
  ) => {
    flushPendingDebounce();

    if (newText === content) return;

    // Always push current pre-mutation state to undo stack
    const preSnapshot = getCurrentSnapshot(content, el, source);
    undoStackRef.current.push(preSnapshot);
    if (undoStackRef.current.length > maxHistory) undoStackRef.current.shift();

    // Prepare post-mutation snapshot
    const postCursorStart = newCursorStart !== undefined ? newCursorStart : (el ? el.selectionStart : 0);
    const postCursorEnd = newCursorEnd !== undefined ? newCursorEnd : (el ? el.selectionEnd : 0);
    const postSnapshot: UndoRedoSnapshot = {
      text: newText,
      cursorStart: postCursorStart,
      cursorEnd: postCursorEnd,
      scrollTop: el ? el.scrollTop : 0,
      source,
      timestamp: Date.now(),
    };

    activeSnapshotRef.current = postSnapshot;
    redoStackRef.current = []; // Clear redo stack on new mutation

    setContentState(newText);
    onContentChange(newText);
    updateFlags();
  }, [content, flushPendingDebounce, getCurrentSnapshot, maxHistory, onContentChange, updateFlags]);

  // Handle user typing keystrokes with smart debouncing
  const handleTypingChange = useCallback((
    newText: string,
    el: HTMLTextAreaElement | null
  ) => {
    if (!isTypingSessionRef.current) {
      // Start of a new typing session: push pre-typing snapshot to undo stack
      undoStackRef.current.push(activeSnapshotRef.current);
      if (undoStackRef.current.length > maxHistory) undoStackRef.current.shift();
      isTypingSessionRef.current = true;
      redoStackRef.current = [];
    }

    // Update active snapshot with current typing progress
    activeSnapshotRef.current = {
      text: newText,
      cursorStart: el ? el.selectionStart : 0,
      cursorEnd: el ? el.selectionEnd : 0,
      scrollTop: el ? el.scrollTop : 0,
      source: 'user',
      timestamp: Date.now(),
    };

    setContentState(newText);
    onContentChange(newText);
    updateFlags();

    // Reset debounce timer for typing session completion
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      isTypingSessionRef.current = false;
    }, debounceMs);
  }, [debounceMs, maxHistory, onContentChange, updateFlags]);

  // Perform Undo operation
  const handleUndo = useCallback((el?: HTMLTextAreaElement | null) => {
    flushPendingDebounce();
    if (undoStackRef.current.length === 0) return;

    // Push current active state to redo stack
    const currentSnap = getCurrentSnapshot(content, el, activeSnapshotRef.current.source);
    redoStackRef.current.push(currentSnap);

    // Pop target state from undo stack
    const previousSnapshot = undoStackRef.current.pop()!;
    activeSnapshotRef.current = previousSnapshot;

    setContentState(previousSnapshot.text);
    onContentChange(previousSnapshot.text);
    updateFlags();

    // Restore focus, cursor selection, and scroll position
    if (el) {
      setTimeout(() => {
        el.focus();
        el.setSelectionRange(previousSnapshot.cursorStart, previousSnapshot.cursorEnd);
        el.scrollTop = previousSnapshot.scrollTop;
      }, 10);
    }
  }, [content, flushPendingDebounce, getCurrentSnapshot, onContentChange, updateFlags]);

  // Perform Redo operation
  const handleRedo = useCallback((el?: HTMLTextAreaElement | null) => {
    flushPendingDebounce();
    if (redoStackRef.current.length === 0) return;

    // Push current active state to undo stack
    const currentSnap = getCurrentSnapshot(content, el, activeSnapshotRef.current.source);
    undoStackRef.current.push(currentSnap);

    // Pop target state from redo stack
    const nextSnapshot = redoStackRef.current.pop()!;
    activeSnapshotRef.current = nextSnapshot;

    setContentState(nextSnapshot.text);
    onContentChange(nextSnapshot.text);
    updateFlags();

    // Restore focus, cursor selection, and scroll position
    if (el) {
      setTimeout(() => {
        el.focus();
        el.setSelectionRange(nextSnapshot.cursorStart, nextSnapshot.cursorEnd);
        el.scrollTop = nextSnapshot.scrollTop;
      }, 10);
    }
  }, [content, flushPendingDebounce, getCurrentSnapshot, onContentChange, updateFlags]);

  // Sync external file content updates (e.g. from AI Chat or disk reloads)
  const syncExternalContent = useCallback((externalText: string, el?: HTMLTextAreaElement | null) => {
    if (externalText === content) return;
    pushAtomicMutation(externalText, el || null, 'ai');
  }, [content, pushAtomicMutation]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, []);

  return {
    content,
    canUndo,
    canRedo,
    handleTypingChange,
    pushAtomicMutation,
    handleUndo,
    handleRedo,
    resetEngine,
    syncExternalContent,
  };
}
