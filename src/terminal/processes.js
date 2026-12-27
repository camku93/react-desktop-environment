import { music } from "../music.js";
import { currentUser } from "../login.js";

const BASE = [
  { pid: 1, user: "root", stat: "Ss", cmd: "/sbin/openrc-init", mem: 0.1 },
  { pid: 148, user: "root", stat: "Ss", cmd: "/sbin/udevd --daemon", mem: 0.2 },
  { pid: 214, user: "root", stat: "Ss", cmd: "/usr/bin/dbus-daemon --system", mem: 0.1 },
  { pid: 298, user: "root", stat: "Ssl", cmd: "/usr/bin/NetworkManager -n", mem: 0.6 },
  { pid: 312, user: "root", stat: "Ss", cmd: "sshd: /usr/sbin/sshd -D [listener]", mem: 0.1 },
  { pid: 340, user: "root", stat: "Ss", cmd: "/usr/sbin/crond -n", mem: 0.0 },
  { pid: 702, user: "root", stat: "Ssl", cmd: "/usr/lib/Xorg :0 vt1", mem: 1.9 },
  { pid: 811, stat: "Sl", cmd: "cinnamon --replace", mem: 4.2 },
  { pid: 830, stat: "S", cmd: "dunst", mem: 0.3 },
  { pid: 833, stat: "S", cmd: "picom -b", mem: 0.5 },
];

const terminals = new Map();
let nextPid = 1000;

export function registerTerminal(close) {
  const pid = nextPid;
  nextPid += 2;
  terminals.set(pid, close);
  return { pid, release: () => terminals.delete(pid) };
}

export function listProcesses() {
  const me = currentUser();
  const list = BASE.map((p) => ({ user: me, ...p }));
  let tty = 0;
  for (const [pid, close] of terminals) {
    list.push({ pid: pid - 1, user: me, stat: "S", cmd: "st", mem: 0.4, kill: close });
    list.push({ pid, user: me, stat: "Ss+", cmd: "/bin/zsh", mem: 0.3, tty: `pts/${tty++}`, kill: close });
  }
  if (music.state.playing) list.push({ pid: 962, user: me, stat: "Sl", cmd: "mpv --no-video", mem: 1.1, kill: () => music.stop() });
  return list;
}
