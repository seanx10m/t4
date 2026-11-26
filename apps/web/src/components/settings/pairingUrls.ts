import { setPairingTokenOnUrl } from "@t3tools/shared/remote";

export function resolveDesktopPairingUrl(endpointUrl: string, credential: string): string {
  const url = new URL(endpointUrl);
  url.pathname = "/pair";
  return setPairingTokenOnUrl(url, credential).toString();
}

// T4: no hosted pairing page; callers fall back to the endpoint's own /pair URL.
export function resolveHostedPairingUrl(_endpointUrl: string, _credential: string): string | null {
  return null;
}
