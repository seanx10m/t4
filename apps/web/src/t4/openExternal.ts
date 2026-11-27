export function openExternal(url: string): void {
  const bridge = window.desktopBridge;
  if (bridge) {
    void bridge.openExternal(url);
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}
