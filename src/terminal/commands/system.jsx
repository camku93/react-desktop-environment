import { resolvePath, getNode, canRead } from "../shell.js";
import { DESCRIPTIONS, HELP_GROUPS } from "../manual.js";
import { MAN_PAGES } from "../manpages.js";
import { reboot as restart } from "../../boot.js";
import config from "../../../site.config.js";
import Icon from "../../components/Icon.jsx";
import { Pre, flags } from "./util.jsx";
import { formatUptime, systemInfo } from "../sysinfo.js";
import Pager from "../tui/Pager.jsx";
import Top from "../tui/Top.jsx";

const SWATCHES = [950, 900, 800, 700, 600, 500, 400, 300].map((n) => `var(--color-accent-${n})`);

const BUILTINS = new Set(["cd", "alias", "unalias", "export", "history", "exit", "echo", "printf", "pwd", "type", "logout", "source", "."]);

const DEFAULT_ALIASES = { ll: "ls -la", la: "ls -a", l: "ls -1", cls: "clear", vi: "vim", grep: "grep --color=auto" };

function hostIp(host) {
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return host;
  if (host === "localhost" || host === config.hostname) return "127.0.0.1";
  let h = 0;
  for (const c of host) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `${104 + (h % 80)}.${(h >>> 8) % 255}.${(h >>> 16) % 255}.${1 + ((h >>> 24) % 250)}`;
}

export default function systemCommands(ctx) {
  const { session } = ctx;
  const isRoot = () => session.user === "root";
  const aliases = () => session.aliases;

  const reboot = (io) => {
    io.out("Rebooting...");
    setTimeout(restart, 800);
  };

  const sysinfo = (io) => {
      const compact = ctx.compact;
      const info = systemInfo(compact ? 10 : 12);
      io.print(
        <table className="mt-1 font-mono border-collapse" style={{ fontSize: compact ? "calc(0.8125rem * var(--type-scale))" : "1rem" }}>
          <tbody>
            <tr className="align-top">
              <td className="pr-3">
                <Icon icon={config.logo} size={compact ? "5rem" : "7rem"} />
              </td>
              <td className="leading-[1.4] whitespace-pre">
                <span className="text-slate-200 font-bold">{session.user}@{config.hostname}</span>
                {"\n"}
                <span className="text-ui-700">──────────────────</span>
                {info.map(([k, v]) => (
                  <span key={k}>
                    {"\n"}
                    <span className="text-ui-400">{k}</span>
                    <span className="text-ui-700">:</span> <span className="text-ui-300">{v}</span>
                  </span>
                ))}
                {"\n\n"}
                {SWATCHES.map((c) => (
                  <span key={c} className="inline-block w-[1.1rem] h-[0.7rem] mr-0.5" style={{ background: c }} />
                ))}
              </td>
            </tr>
          </tbody>
        </table>,
        [`${session.user}@${config.hostname}`, "──────────────────", ...info.map(([k, v]) => `${k}: ${v}`)].join("\n")
      );
    };

  const commands = {
    help(args, io) {
      io.print(
        <div className="text-ui-300 mt-1 leading-relaxed whitespace-normal break-normal">
          {HELP_GROUPS.map(([title, list]) => (
            <div key={title}>
              <div className="text-ui-400 font-bold">// {title} //</div>
              {ctx.compact ? (
                <div className="whitespace-pre-wrap">{list.join("  ")}</div>
              ) : (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(16ch,1fr))] gap-x-2">
                  {list.map((c) => <span key={c}>{c}</span>)}
                </div>
              )}
            </div>
          ))}
          <div className="text-ui-600 mt-1">tab completes · ↑/↓ history · ctrl+c cancels · ctrl+l clears · man &lt;cmd&gt; for details</div>
        </div>,
        HELP_GROUPS.map(([t, l]) => `// ${t} //\n${l.join("  ")}`).join("\n")
      );
    },

    clear: () => ctx.clear(),
    hostname: (args, io) => io.out(config.hostname),
    date: (args, io) => io.out(new Date().toString()),
    true: () => {},
    false: (args, io) => {
      io.status = 1;
    },

    async sleep(args, io) {
      await io.sleep((parseFloat(args[0]) || 0) * 1000);
    },

    cal(args, io) {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth();
      const first = new Date(year, month, 1).getDay();
      const days = new Date(year, month + 1, 0).getDate();
      const title = now.toLocaleString("en-US", { month: "long" }) + " " + year;
      const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
      const weeks = [];
      for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
      const cell = (d) => (d ? String(d).padStart(2) : "  ");
      io.print(
        <div className="whitespace-pre text-ui-300">
          <div>{title.padStart(10 + Math.ceil(title.length / 2)).padEnd(20)}</div>
          <div className="text-ui-500">Su Mo Tu We Th Fr Sa</div>
          {weeks.map((w, i) => (
            <div key={i}>
              {w.map((d, j) => (
                <span key={j}>
                  {j ? " " : ""}
                  <span className={d === now.getDate() ? "tui-selected" : ""}>{cell(d)}</span>
                </span>
              ))}
            </div>
          ))}
        </div>,
        [title, "Su Mo Tu We Th Fr Sa", ...weeks.map((w) => w.map(cell).join(" "))].join("\n")
      );
    },

    uname(args, io) {
      const f = flags(args);
      if (f.includes("a")) io.out(`Linux ${config.hostname} ${config.kernelVersion} #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux`);
      else if (f.includes("r")) io.out(config.kernelVersion);
      else if (f.includes("n")) io.out(config.hostname);
      else if (f.includes("m")) io.out("x86_64");
      else io.out("Linux");
    },

    uptime(args, io) {
      const t = new Date().toTimeString().slice(0, 8);
      io.out(` ${t} up ${formatUptime()},  1 user,  load average: 0.13, 0.06, 0.01`);
    },

    env(args, io) {
      io.print(<Pre>{ctx.envText()}</Pre>, ctx.envText());
    },
    printenv(args, io) {
      if (args[0]) {
        const v = ctx.getVar(args[0]);
        v === undefined ? (io.status = 1) : io.out(v);
      } else commands.env(args, io);
    },

    export(args, io) {
      for (const pair of args) {
        const [k, ...v] = pair.split("=");
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) io.err(`export: not valid in this context: ${k}`);
        else if (v.length) session.env[k] = v.join("=");
      }
    },

    which(args, io) {
      if (!args.length) return io.err("which: missing argument");
      for (const cmd of args) {
        if (aliases()[cmd]) io.out(`${cmd}: aliased to ${aliases()[cmd]}`);
        else if (BUILTINS.has(cmd)) io.out(`${cmd}: shell built-in command`);
        else if (ctx.has(cmd)) io.out(`/usr/bin/${cmd}`);
        else io.err(`${cmd} not found`);
      }
    },
    type: (args, io) => commands.which(args, io),

    whatis(args, io) {
      for (const cmd of args) DESCRIPTIONS[cmd] ? io.out(`${cmd.padEnd(12)} - ${DESCRIPTIONS[cmd]}`) : io.err(`${cmd}: nothing appropriate.`);
    },

    async man(args, io) {
      const cmd = args[0];
      if (!cmd) return io.err("What manual page do you want?\nFor example, try 'man man'.");
      if (!DESCRIPTIONS[cmd]) return io.err(`No manual entry for ${cmd}`);
      const usage = ctx.usage(cmd);
      const page = MAN_PAGES[cmd] || {};
      const desc = page.desc || `${DESCRIPTIONS[cmd].charAt(0).toUpperCase() + DESCRIPTIONS[cmd].slice(1)}.`;
      const wrap = (str, indent = 7, width = 72) => {
        const out = [];
        let line = "";
        for (const word of str.split(" ")) {
          if (line && (line + " " + word).length > width - indent) out.push(" ".repeat(indent) + line), (line = word);
          else line = line ? line + " " + word : word;
        }
        if (line) out.push(" ".repeat(indent) + line);
        return out;
      };
      const title = `${cmd.toUpperCase()}(1)`;
      const text = [
        `${title}${" ".repeat(Math.max(2, 24 - title.length))}${config.os} Manual${" ".repeat(Math.max(2, 24 - title.length))}${title}`,
        "",
        "NAME",
        `       ${cmd} - ${DESCRIPTIONS[cmd]}`,
        "",
        "SYNOPSIS",
        `       ${usage}`,
        "",
        "DESCRIPTION",
        ...wrap(desc),
        ...(page.opts ? ["", "OPTIONS", ...page.opts.flatMap(([flag, what]) => [`       ${flag}`, ...wrap(what, 14), ""])] : [""]),
        ...(page.ex ? ["EXAMPLES", ...page.ex.map((e) => `       $ ${e}`), ""] : []),
        "SEE ALSO",
        `       ${(page.see || ["help", "whatis"]).map((c) => `${c}(1)`).join(", ")}`,
        "",
        `${config.os}${" ".repeat(30)}December 2026`,
      ].join("\n");
      if (io.capture) return io.out(text);
      await ctx.tui((exit) => <Pager text={text} title={`Manual page ${cmd}(1)`} onExit={exit} />);
    },

    alias(args, io) {
      const all = aliases();
      const show = (k) =>
        io.print(
          <div className="text-ui-300">
            {k}=<span className="text-ui-400">'{all[k]}'</span>
          </div>,
          `${k}='${all[k]}'`
        );
      if (!args.length) return Object.keys(all).sort().forEach(show);
      for (const a of args) {
        const eq = a.indexOf("=");
        if (eq > 0) session.aliases[a.slice(0, eq)] = a.slice(eq + 1);
        else if (all[a]) show(a);
        else io.err(`alias: ${a}: not found`);
      }
    },

    unalias(args, io) {
      for (const a of args) {
        if (session.aliases[a]) delete session.aliases[a];
        else io.err(`unalias: no such hash table element: ${a}`);
      }
    },

    history(args, io) {
      const list = ctx.history();
      if (flags(args).includes("c")) return ctx.clearHistory();
      const pad = String(list.length).length;
      const shown = list.slice(-(parseInt(args[0]) || list.length));
      const offset = list.length - shown.length;
      io.print(
        <>
          {shown.map((c, i) => (
            <div key={i} className="text-ui-300 whitespace-pre">
              <span className="text-ui-600">{String(offset + i + 1).padStart(pad + 1)}</span>
              {"  " + c}
            </div>
          ))}
        </>,
        shown.map((c, i) => `${String(offset + i + 1).padStart(pad + 1)}  ${c}`).join("\n")
      );
    },

    ps(args, io) {
      const all = /[aex]/.test(args.join(""));
      const procs = ctx.processes();
      if (all) {
        const text = "USER         PID STAT CMD\n" + procs.map((p) => `${p.user.padEnd(12)} ${String(p.pid).padStart(4)}  ${p.stat.padEnd(4)} ${p.cmd}`).join("\n");
        io.print(
          <Pre>
            <span className="text-ui-500">{"USER         PID STAT CMD\n"}</span>
            {text.split("\n").slice(1).join("\n")}
          </Pre>,
          text
        );
      } else {
        const mine = procs.filter((p) => p.tty);
        const text = "    PID TTY          TIME CMD\n" + mine.map((p) => `${String(p.pid).padStart(7)} ${p.tty.padEnd(8)} 00:00:00 ${p.cmd.split(" ")[0].split("/").pop()}`).join("\n");
        io.print(
          <Pre>
            <span className="text-ui-500">{"    PID TTY          TIME CMD\n"}</span>
            {text.split("\n").slice(1).join("\n")}
          </Pre>,
          text
        );
      }
    },

    async top(args, io) {
      await ctx.tui((exit) => <Top variant="top" compact={ctx.compact} user={session.user} processes={ctx.processes} onExit={exit} />);
    },
    async htop(args, io) {
      await ctx.tui((exit) => <Top variant="htop" compact={ctx.compact} user={session.user} processes={ctx.processes} onExit={exit} />);
    },

    kill(args, io) {
      const pid = parseInt(args.filter((a) => !a.startsWith("-"))[0]);
      if (!pid) return io.err("kill: usage: kill [-s sigspec | -n signum | -sigspec] pid");
      const proc = ctx.processes().find((p) => p.pid === pid);
      if (!proc) return io.err(`kill: kill ${pid} failed: no such process`);
      if (proc.user === "root" && !isRoot()) return io.err(`kill: kill ${pid} failed: operation not permitted`);
      if (pid === 1) return io.err("kill: kill 1 failed: operation not permitted");
      if (proc.kill) proc.kill();
    },

    df(args, io) {
      const h = flags(args).includes("h");
      const text = h
        ? "Filesystem      Size  Used Avail Use% Mounted on\n/dev/sda1       500G   42G  458G   9% /\ntmpfs           7.8G     0  7.8G   0% /dev/shm\ntmpfs           1.6G  1.2M  1.6G   1% /run"
        : "Filesystem     1K-blocks     Used Available Use% Mounted on\n/dev/sda1      524288000 44040192 480247808   9% /\ntmpfs            8178688        0   8178688   0% /dev/shm\ntmpfs            1635740     1228   1634512   1% /run";
      io.print(<Pre>{text}</Pre>, text);
    },

    free(args, io) {
      const text = flags(args).includes("h")
        ? "               total        used        free      shared  buff/cache   available\nMem:            15Gi       3.9Gi       7.8Gi       312Mi       2.6Gi        11Gi\nSwap:          3.9Gi          0B       3.9Gi"
        : "               total        used        free      shared  buff/cache   available\nMem:        16384000     4096000     8192420      319488     2660472    12648312\nSwap:        4096000           0     4096000";
      io.print(<Pre>{text}</Pre>, text);
    },

    ip(args, io) {
      const sub = args[0] || "";
      let text;
      if ("route".startsWith(sub) && sub) {
        text = "default via 192.168.1.1 dev eth0 proto dhcp src 192.168.1.100 metric 100\n192.168.1.0/24 dev eth0 proto kernel scope link src 192.168.1.100 metric 100";
      } else if ("address".startsWith(sub) && sub) {
        text = [
          "1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000",
          "    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00",
          "    inet 127.0.0.1/8 scope host lo",
          "2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000",
          "    link/ether 52:54:00:12:34:56 brd ff:ff:ff:ff:ff:ff",
          "    inet 192.168.1.100/24 brd 192.168.1.255 scope global dynamic eth0",
        ].join("\n");
      } else return io.err('Usage: ip [ OPTIONS ] OBJECT { COMMAND | help }\nwhere  OBJECT := { address | route }');
      io.print(<Pre>{text}</Pre>, text);
    },

    ifconfig(args, io) {
      const text = "eth0: flags=4163<UP,BROADCAST,RUNNING,MULTICAST>  mtu 1500\n        inet 192.168.1.100  netmask 255.255.255.0  broadcast 192.168.1.255\n        ether 52:54:00:12:34:56  txqueuelen 1000  (Ethernet)\n\nlo: flags=73<UP,LOOPBACK,RUNNING>  mtu 65536\n        inet 127.0.0.1  netmask 255.0.0.0\n        loop  txqueuelen 1000  (Local Loopback)";
      io.print(<Pre>{text}</Pre>, text);
    },

    async ping(args, io) {
      const countIdx = args.indexOf("-c");
      const count = countIdx >= 0 ? parseInt(args[countIdx + 1]) || 4 : Infinity;
      const host = args.filter((a, i) => !a.startsWith("-") && args[i - 1] !== "-c")[0];
      if (!host) return io.err("ping: usage error: Destination address required");
      const ip = hostIp(host);
      const local = ip === "127.0.0.1";
      const times = [];
      io.out(`PING ${host} (${ip}) 56(84) bytes of data.`);
      try {
        for (let seq = 1; seq <= count; seq++) {
          if (seq > 1) await io.sleep(1000);
          const t = local ? 0.03 + Math.random() * 0.03 : 18 + Math.random() * 14;
          times.push(t);
          io.out(`64 bytes from ${host} (${ip}): icmp_seq=${seq} ttl=${local ? 64 : 54} time=${t.toFixed(local ? 3 : 1)} ms`);
        }
      } catch (e) {
        if (e.name !== "AbortError") throw e;
      }
      const sum = times.reduce((a, b) => a + b, 0);
      const fmt = (v) => v.toFixed(3);
      io.out(`\n--- ${host} ping statistics ---`);
      io.out(`${times.length} packets transmitted, ${times.length} received, 0% packet loss, time ${Math.max(0, times.length - 1) * 1000}ms`);
      if (times.length) io.out(`rtt min/avg/max/mdev = ${fmt(Math.min(...times))}/${fmt(sum / times.length)}/${fmt(Math.max(...times))}/${fmt(Math.random() * 2)} ms`);
    },

    "rc-status"(args, io) {
      io.print(
        <div className="text-ui-300 whitespace-pre">
          {"Runlevel: default\n"}
          {["sshd", "NetworkManager", "dbus", "cronie"].map((s) => (
            <div key={s}>
              {" "}
              <span className="text-green-400">{s.padEnd(40)}</span>[  started  ]
            </div>
          ))}
        </div>,
        "Runlevel: default\n sshd [ started ]\n NetworkManager [ started ]\n dbus [ started ]\n cronie [ started ]"
      );
    },

    "rc-service"(args, io) {
      if (!isRoot()) return io.err(" * rc-service: superuser access required");
      if (!args[0]) return io.err("rc-service: service name required");
      const action = args[1] || "status";
      if (action === "status") io.print(<span className="text-ui-300"> * status: <span className="text-green-400">started</span></span>, " * status: started");
      else io.out(` * ${action === "stop" ? "Stopping" : action === "restart" ? "Restarting" : "Starting"} ${args[0]} ...  [ ok ]`);
    },

    "rc-update"(args, io) {
      if (!isRoot()) return io.err(" * rc-update: superuser access required");
      if (args[0] === "add" && args[1]) io.out(` * service ${args[1]} added to runlevel ${args[2] || "default"}`);
      else if (args[0] === "del" && args[1]) io.out(` * service ${args[1]} removed from runlevel ${args[2] || "default"}`);
      else io.out("        sshd | default\n       dbus | default\n     cronie | default\n NetworkManager | default");
    },

    reboot(args, io) {
      if (!isRoot()) return io.err("reboot: must be superuser.");
      reboot(io);
    },

    shutdown(args, io) {
      if (!isRoot()) return io.err("shutdown: must be superuser.");
      if (args.includes("-r")) return reboot(io);
      if (!args.some((a) => a === "now" || a === "-h" || a === "-P")) return io.err("Usage: shutdown -h now | shutdown -r now");
      ctx.shutdown();
    },

    poweroff(args, io) {
      if (!isRoot()) return io.err("poweroff: must be superuser.");
      ctx.shutdown();
    },

    neofetch: (args, io) => sysinfo(io),
    fastfetch: (args, io) => sysinfo(io),

    async sh(args, io) {
      if (args[0] === "-c") {
        if (!args[1]) return io.err("sh: -c: option requires an argument");
        return ctx.runScript(args[1], io, ["sh", ...args.slice(2)]);
      }
      const file = args.find((x) => !x.startsWith("-"));
      if (!file) return io.err("sh: interactive shells are not supported here, use -c or a script file");
      const path = resolvePath(session, file);
      const node = getNode(path);
      if (!node || node.type === "dir") return io.err(`sh: ${file}: ${node ? "Is a directory" : "No such file or directory"}`);
      if (!canRead(session, path)) return io.err(`sh: ${file}: Permission denied`);
      if (node.binary) return io.err(`sh: ${file}: cannot execute binary file`);
      await ctx.runScript(node.content ?? "", io, [file, ...args.slice(args.indexOf(file) + 1)]);
    },
    bash: (args, io) => commands.sh(args, io),
    zsh: (args, io) => commands.sh(args, io),
    source: (args, io) => (args[0] ? commands.sh(args, io) : io.err("source: not enough arguments")),
    ".": (args, io) => commands.source(args, io),

    mount(args, io) {
      if (args.length) return io.err(isRoot() ? "mount: only listing mounts is supported" : "mount: only root can do that");
      const text = [
        "/dev/sda1 on / type ext4 (rw,relatime)",
        "/dev/sda2 on /boot type vfat (rw,relatime,fmask=0022,dmask=0022)",
        "proc on /proc type proc (rw,nosuid,nodev,noexec,relatime)",
        "sysfs on /sys type sysfs (rw,nosuid,nodev,noexec,relatime)",
        "devtmpfs on /dev type devtmpfs (rw,nosuid,size=8178688k,mode=755)",
        "tmpfs on /dev/shm type tmpfs (rw,nosuid,nodev)",
        "tmpfs on /run type tmpfs (rw,nosuid,nodev,mode=755)",
        "tmpfs on /tmp type tmpfs (rw,nosuid,nodev)",
      ].join("\n");
      io.print(<Pre>{text}</Pre>, text);
    },

    nologin(args, io) {
      io.out("This account is currently not available.");
      io.status = 1;
    },

    openrc(args, io) {
      if (!isRoot()) return io.err(" * openrc: superuser access required");
      const level = args[0] || "default";
      if (!["default", "boot", "sysinit", "shutdown", "single", "nonetwork"].includes(level)) return io.err(` * openrc: \`${level}' is not a valid runlevel`);
      io.out(` * Switching to runlevel ${level}\n * All services already started  [ ok ]`);
    },
    "openrc-init": (args, io) => io.err("openrc-init: must run as PID 1"),
  };

  return commands;
}

export { DEFAULT_ALIASES };
