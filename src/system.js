import { createContext, useContext } from "react";

export const SystemContext = createContext(null);

export const useSystem = () => useContext(SystemContext);
