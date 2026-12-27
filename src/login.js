import config from "../site.config.js";
import { getUser } from "./terminal/shell.js";

export function currentUser() {
  const name = localStorage.getItem("desktop-user");
  return name && (name === "root" || getUser(name)) ? name : config.username;
}

export const homeOf = (name = currentUser()) => (name === "root" ? "/root" : getUser(name)?.home || `/home/${name}`);
