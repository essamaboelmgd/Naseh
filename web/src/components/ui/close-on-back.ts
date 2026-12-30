interface CloseWatcherLike {
  onclose: (() => void) | null;
  destroy: () => void;
}

type CloseWatcherWindow = Window & { CloseWatcher?: new () => CloseWatcherLike };

/** Lets Android's Back button close only what is on top; browsers without it lose nothing. */
export function closeOnBack(onClose: () => void) {
  const { CloseWatcher } = window as CloseWatcherWindow;
  if (!CloseWatcher) return undefined;
  const watcher = new CloseWatcher();
  watcher.onclose = onClose;
  return () => watcher.destroy();
}
