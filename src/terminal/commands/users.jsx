import {
  homeDir, getNode, addEntry, removeEntry, getUser, groupsOf, groupExists, addUser, removeUser, addToGroups, addGroup,
  setPassword, checkPassword, canRead, setShell, lockUser, hasPassword, noPasswordSudo, rootPasswordIsDefault,
} from "../shell.js";

const VALID_NAME = /^[a-z_][a-z0-9_-]{0,31}$/;
const SUDO_GRACE = 5 * 60 * 1000;
const PROTECTED = { root: 1 };

function optionParser(args, withValue) {
  const opts = {};
  const rest = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith("-") && a.length > 1) {
      for (const [j, flag] of [...a.slice(1)].entries()) {
        if (withValue.includes(flag)) {
          opts[flag] = a.slice(j + 2) || args[++i];
          break;
        }
        opts[flag] = true;
      }
    } else rest.push(a);
  }
  return { opts, rest };
}


export default function userCommands(ctx) {
  const { session } = ctx;
  const isRoot = () => session.user === "root";
  const sudoUntil = {};

  const lockError = (io, cmd, file = "/etc/passwd") => {
    io.err(`${cmd}: Permission denied.`);
    io.err(`${cmd}: cannot lock ${file}; try again later.`);
  };

  const switchUser = (io, target, login) => {
    const user = target === "root" ? { home: "/root" } : getUser(target);
    session.stack.push({ user: session.user, cwd: session.cwd, prevCwd: session.prevCwd });
    session.user = target;
    if (login || !canRead(session, session.cwd)) {
      if (getNode(user.home)?.type === "dir") session.cwd = user.home;
      else io.err(`su: warning: cannot change directory to ${user.home}: No such file or directory`);
    }
  };

  const askPassword = (prompt) => ctx.ask({ prompt, secret: true, raw: true });

  const passwordless = async (io, prompt) => {
    io.out(
      `${session.user} has no password. Just press Enter to continue.\n\nWant your own account instead? Type:\n  sudo useradd -m -G wheel yourname\n  sudo passwd yourname\n  su - yourname`,
      "text-ui-400"
    );
    await askPassword(prompt);
  };

  const sortedGroups = (name) => {
    const gid = getUser(name)?.gid;
    return groupsOf(name).sort((a, b) => (a.gid === gid ? -1 : b.gid === gid ? 1 : a.gid - b.gid));
  };

  const commands = {
    async su(args, io) {
      const login = args.some((a) => a === "-" || a === "-l" || a === "--login");
      const target = args.find((a) => !a.startsWith("-")) || "root";
      if (!getUser(target)) return io.err(`su: user ${target} does not exist or the user entry does not contain all the required fields`);
      if (!isRoot() && target === "root" && rootPasswordIsDefault()) io.out('The root password is "root".', "text-ui-400");
      if (!isRoot() && target !== "root" && !hasPassword(session.user) && !hasPassword(target)) await passwordless(io, "Password: ");
      else if (!isRoot()) {
        const password = await askPassword("Password: ");
        if (!checkPassword(target, password)) {
          await io.sleep(1200);
          return io.err("su: Authentication failure");
        }
      }
      switchUser(io, target, login);
    },

    exit(args, io) {
      const prev = session.stack.pop();
      if (!prev) return ctx.closeSelf();
      Object.assign(session, prev);
      io.out("logout", "text-ui-500");
    },
    logout: (args, io) => commands.exit(args, io),

    async sudo(args, io) {
      if (!args.length) return io.err("usage: sudo -h | -K | -k | -V\nusage: sudo [-i | -s] [command [arg ...]]");
      const me = session.user;
      if (args[0] === "-k" || args[0] === "-K") {
        delete sudoUntil[me];
        if (args.length === 1) return;
        args = args.slice(1);
      }
      if (me !== "root") {
        if (!groupsOf(me).some((g) => g.name === "wheel")) {
          return io.err(`${me} is not in the sudoers file.`);
        }
        if (!hasPassword(me) && Date.now() > (sudoUntil[me] || 0)) {
          await passwordless(io, `[sudo] password for ${me}: `);
          sudoUntil[me] = Date.now() + SUDO_GRACE;
        } else if (!noPasswordSudo(me) && Date.now() > (sudoUntil[me] || 0)) {
          let ok = false;
          for (let attempt = 0; attempt < 3 && !ok; attempt++) {
            const password = await askPassword(`[sudo] password for ${me}: `);
            ok = checkPassword(me, password);
            if (!ok) {
              await io.sleep(1000);
              io.err(attempt < 2 ? "Sorry, try again." : "sudo: 3 incorrect password attempts");
            }
          }
          if (!ok) return;
          sudoUntil[me] = Date.now() + SUDO_GRACE;
        }
      }
      const [sub, ...rest] = args.map((a) => (/^~(\/|$)/.test(a) ? homeDir(session) + a.slice(1) : a));
      if (sub === "-i" || sub === "-s") return switchUser(io, "root", sub === "-i");
      if (sub === "su") {
        const login = rest.some((a) => a === "-" || a === "-l");
        const target = rest.find((a) => !a.startsWith("-")) || "root";
        if (!getUser(target)) return io.err(`su: user ${target} does not exist or the user entry does not contain all the required fields`);
        return switchUser(io, target, login);
      }
      const prev = session.user;
      session.user = "root";
      try {
        await ctx.exec(sub, rest, io, `sudo: ${sub}: command not found`);
      } finally {
        if (session.user === "root") session.user = prev;
      }
    },

    useradd(args, io) {
      const { opts, rest } = optionParser(args, ["d", "G", "s", "c", "g"]);
      const name = rest[0];
      if (!name) return io.err("Usage: useradd [options] LOGIN\n\n  -m  create the user's home directory\n  -G  list of supplementary groups\n  -s  login shell of the new account\n  -d  home directory of the new account");
      if (!isRoot()) return lockError(io, "useradd");
      if (!VALID_NAME.test(name)) return io.err(`useradd: invalid user name '${name}': use --badname to ignore`);
      if (getUser(name)) return io.err(`useradd: user '${name}' already exists`);
      const groups = opts.G ? opts.G.split(",").filter(Boolean) : [];
      const missing = groups.find((g) => !groupExists(g));
      if (missing) return io.err(`useradd: group '${missing}' does not exist`);
      if (opts.s && !getNode(opts.s)) io.err(`useradd: Warning: missing or non-executable shell '${opts.s}'`);
      const home = opts.d || `/home/${name}`;
      addUser(name, { home, shell: opts.s || "/bin/bash", groups });
      if (opts.m) {
        if (getNode(home)) io.err(`useradd: warning: the home directory ${home} already exists.`);
        else {
          addEntry(home, { type: "dir", children: [] });
          for (const file of getNode("/etc/skel")?.children || []) addEntry(`${home}/${file}`, { ...getNode(`/etc/skel/${file}`) });
        }
      }
    },

    userdel(args, io) {
      const { opts, rest } = optionParser(args, []);
      const name = rest[0];
      if (!name) return io.err("Usage: userdel [options] LOGIN\n\n  -r  remove home directory and mail spool");
      if (!isRoot()) return lockError(io, "userdel");
      const user = getUser(name);
      if (!user) return io.err(`userdel: user '${name}' does not exist`);
      if (PROTECTED[name] !== undefined) return io.err(`userdel: user ${name} is currently used by process ${PROTECTED[name]}`);
      if (session.stack.some((s) => s.user === name)) return io.err(`userdel: user ${name} is currently used by process ${1000 + user.uid}`);
      removeUser(name);
      if (opts.r) {
        if (getNode(user.home)) removeEntry(user.home);
        else io.err(`userdel: ${user.home} home directory (${user.home}) not found`);
      }
    },

    usermod(args, io) {
      const { opts, rest } = optionParser(args, ["G", "s", "d"]);
      const name = rest[0];
      if (!name || (!opts.G && !opts.s && !opts.L && !opts.U)) return io.err("Usage: usermod [options] LOGIN\n\n  -a -G GROUPS  add the user to supplementary groups\n  -G GROUPS     set the supplementary groups\n  -s SHELL      new login shell\n  -L / -U       lock / unlock the password");
      if (!isRoot()) return lockError(io, "usermod");
      if (!getUser(name)) return io.err(`usermod: user '${name}' does not exist`);
      if (opts.G) {
        const groups = opts.G.split(",").filter(Boolean);
        const missing = groups.find((g) => !groupExists(g));
        if (missing) return io.err(`usermod: group '${missing}' does not exist`);
        addToGroups(name, groups, !opts.a);
      }
      if (opts.s) setShell(name, opts.s);
      if (opts.L) lockUser(name, true);
      if (opts.U) lockUser(name, false);
    },

    groupadd(args, io) {
      const name = args.find((a) => !a.startsWith("-"));
      if (!name) return io.err("Usage: groupadd [options] GROUP");
      if (!isRoot()) return lockError(io, "groupadd", "/etc/group");
      if (!VALID_NAME.test(name)) return io.err(`groupadd: '${name}' is not a valid group name`);
      if (groupExists(name)) return io.err(`groupadd: group '${name}' already exists`);
      addGroup(name);
    },

    async passwd(args, io) {
      const target = args.find((a) => !a.startsWith("-")) || session.user;
      if (!getUser(target)) return io.err(`passwd: user '${target}' does not exist`);
      if (!isRoot() && target !== session.user) return io.err(`passwd: You may not view or modify password information for ${target}.`);
      if (!isRoot() && hasPassword(target)) {
        io.out(`Changing password for ${target}.`);
        const current = await askPassword("Current password: ");
        if (!checkPassword(target, current)) {
          await io.sleep(1000);
          io.err("passwd: Authentication token manipulation error");
          return io.err("passwd: password unchanged");
        }
      }
      const first = await askPassword("New password: ");
      if (!first) {
        io.err("No password has been supplied.");
        return io.err("passwd: Authentication token manipulation error\npasswd: password unchanged");
      }
      const second = await askPassword("Retype new password: ");
      if (first !== second) {
        io.err("Sorry, passwords do not match.");
        return io.err("passwd: Authentication token manipulation error\npasswd: password unchanged");
      }
      setPassword(target, first);
      io.out("passwd: password updated successfully");
    },

    id(args, io) {
      const name = args[0] || session.user;
      if (name === "root" || (!args[0] && isRoot())) return io.out("uid=0(root) gid=0(root) groups=0(root),1(bin),2(daemon),10(wheel)");
      const user = getUser(name);
      if (!user) return io.err(`id: '${name}': no such user`);
      const groups = sortedGroups(name);
      io.out(`uid=${user.uid}(${name}) gid=${user.gid}(${name}) groups=${groups.map((g) => `${g.gid}(${g.name})`).join(",")}`);
    },

    groups(args, io) {
      const name = args[0] || session.user;
      if (!getUser(name)) return io.err(`groups: '${name}': no such user`);
      io.out(sortedGroups(name).map((g) => g.name).join(" "));
    },

    who(args, io) {
      const users = [...new Set([...session.stack.map((s) => s.user), session.user])];
      io.out(users.map((u, i) => `${u.padEnd(9)}pts/${i}        ${new Date().toISOString().slice(0, 16).replace("T", " ")}`).join("\n"));
    },

    whoami: (args, io) => io.out(session.user),
  };

  return commands;
}
