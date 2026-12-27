import { useSyncExternalStore } from "react";
import { watchFs, fsRevision } from "../terminal/shell.js";

export default function useFs() {
  return useSyncExternalStore(watchFs, fsRevision);
}
