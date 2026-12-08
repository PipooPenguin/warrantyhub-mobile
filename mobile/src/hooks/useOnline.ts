import { useNetworkState } from "expo-network";

/** true / false once known; treats "unknown" as online so we don't flash the banner on launch. */
export function useOnline(): boolean {
  const net = useNetworkState();
  if (net.isConnected === false) return false;
  if (net.isInternetReachable === false) return false;
  return true;
}
