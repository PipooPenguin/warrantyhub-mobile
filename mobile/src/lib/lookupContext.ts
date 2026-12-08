import { createContext } from "react";

export const LookupContext = createContext<{
  token: string | null;
  setToken: (token: string) => void;
}>({ token: null, setToken: () => undefined });
