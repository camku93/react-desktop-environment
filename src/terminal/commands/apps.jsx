import config from "../../../site.config.js";
import { UPDATES_LOG } from "../../data/updates.js";
import { SONGS } from "../../data/songs.js";
import { music, formatTime } from "../../music.js";
import { getNode, realPath, canRead, canWrite, writeFile, resolvePath, mediaName } from "../shell.js";
import { operands, makeReader, inputs } from "./util.jsx";
import { PHOTOS, PHOTO_DIR, photoIndex } from "../../data/photos.js";
import { openPath } from "../../files.js";
import Pager from "../tui/Pager.jsx";
import Editor from "../tui/Editor.jsx";
import NewsReader from "../../components/apps/NewsReader.jsx";
import MpvStatus from "../tui/MpvStatus.jsx";

const BASE_PACKAGES = [
  ["base", "3-2"], [config.kernel, `${config.kernelVersion.split("-")[0]}-1`], ["openrc", "0.54.2-1"], ["pacman", "6.1.0-3"], ["zsh", "5.9-5"],
  ["neovim", "0.10.0-2"], ["st", "0.9.2-1"], ["mpv", "1:0.38.0-1"], ["htop", "3.3.0-3"], ["neofetch", "7.1.0-2"], ["fastfetch", "2.31.0-1"],
];

const NEWS_UPGRADES = 3;
const latestNews = () => [...UPDATES_LOG].sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, NEWS_UPGRADES);

const UPGRADED_KEY = "desktop-pacman";
const upgraded = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem(UPGRADED_KEY)) || []);
  } catch {
    return new Set();
  }
};
const markUpgraded = (list) => {
  const done = upgraded();
  list.forEach((u) => done.add(`${u.pkg}@${u.nw}`));
  localStorage.setItem(UPGRADED_KEY, JSON.stringify([...done]));
};

const bar = (n, total) => {
  const filled = Math.round((n / total) * 20);
  return "[" + "#".repeat(filled) + "-".repeat(20 - filled) + "]";
};

const songFor = (path) => SONGS.findIndex((s) => s.file.endsWith("/" + mediaName(path)));

export default function appCommands(ctx) {
  const { session } = ctx;
  const resolve = (t) => resolvePath(session, t);
  const read = makeReader(session, resolve);
  const isRoot = () => session.user === "root";

  const edit = async (mode, args, io) => {
    const arg = operands(args)[0];
    const path = arg ? resolve(arg) : null;
    const node = path ? getNode(path) : null;
    if (node?.type === "dir") return io.err(`${mode}: ${arg}: Is a directory`);
    if (path && node && !canRead(session, path)) return io.err(`${mode}: ${arg}: Permission denied`);
    const save = (content) => {
      if (!path) return "No file name";
      if (!canWrite(session, path)) return mode === "vim" ? `"${arg}" E212: Can't open file for writing` : `[ Error writing ${arg}: Permission denied ]`;
      return writeFile(path, content && !content.endsWith("\n") ? content + "\n" : content) ? null : `Can't write ${arg}`;
    };
    await ctx.tui((exit) => (
      <Editor
        mode={mode}
        name={arg || ""}
        isNew={!node}
        initial={node?.binary ? "" : (node?.content ?? "").replace(/\n$/, "")}
        onSave={save}
        onExit={exit}
      />
    ));
  };

  const page = async (args, io) => {
    const sources = inputs("less", operands(args), io, read);
    if (!sources.length) return;
    const text = sources.map((s) => s.text).join("\n");
    if (io.capture) return io.out(text);
    await ctx.tui((exit) => <Pager text={text} title={operands(args)[0] || "(stdin)"} onExit={exit} />);
  };

  const commands = {
    vim: (args, io) => edit("vim", args, io),
    vi: (args, io) => edit("vim", args, io),
    nvim: (args, io) => edit("vim", args, io),
    nano: (args, io) => edit("nano", args, io),
    less: page,
    more: page,

    async news(args, io) {
      await ctx.tui((exit) => <NewsReader onExit={exit} />);
    },

    async mpv(args, io) {
      const files = operands(args);
      if (!files.length) return io.err("Usage:   mpv [options] [url|path/]filename");
      for (const arg of files) {
        const path = resolve(arg);
        if (!getNode(path)) {
          io.err(`Cannot open file '${arg}': No such file or directory`);
          continue;
        }
        const index = songFor(path);
        if (index < 0) {
          io.err(`Failed to recognize file format.\nExiting... (Errors when loading file)`);
          continue;
        }
        io.out(`Playing: ${arg}`);
        io.out(` (+) Audio --aid=1 (mp3 2ch 44100Hz)`, "text-ui-500");
        io.out(`File tags:\n Artist: ${SONGS[index].artist}\n Title: ${SONGS[index].title}`, "text-ui-500");
        music.play(index);
        const statusId = io.print(<MpvStatus />, "");
        try {
          await io.sleep(400);
          while (music.state.index === index && (music.state.playing || music.state.current === 0)) await io.sleep(250);
        } catch (e) {
          if (e.name !== "AbortError") throw e;
          music.stop();
          ctx.remove(statusId);
          io.out(`A: ${formatTime(music.state.current)} / ${formatTime(music.state.duration)}`, "text-ui-400");
          io.out("\nExiting... (Quit)");
          return;
        }
        ctx.remove(statusId);
        io.out(`A: ${formatTime(music.state.duration)} / ${formatTime(music.state.duration)} (100%)`, "text-ui-400");
      }
      io.out("\nExiting... (End of file)");
    },

    playerctl(args, io) {
      const s = music.state;
      const action = args[0];
      if (!action) return io.err("Usage: playerctl play|pause|play-pause|next|previous|stop|status|metadata");
      if (!s.loaded && action !== "play" && action !== "play-pause") return io.err("No players found");
      const actions = {
        play: () => music.play(),
        pause: () => music.pause(),
        "play-pause": () => music.toggle(),
        next: () => music.next(),
        previous: () => music.prev(),
        stop: () => music.stop(),
        status: () => io.out(s.playing ? "Playing" : s.current > 0 ? "Paused" : "Stopped"),
        metadata: () => io.out(`mpv xesam:artist  ${SONGS[s.index].artist}\nmpv xesam:title   ${SONGS[s.index].title}\nmpv mpris:length  ${Math.round((s.duration || 0) * 1e6)}`),
        volume: () => (args[1] ? music.setVolume(Math.min(1, Math.max(0, parseFloat(args[1])))) : io.out(String(s.volume))),
      };
      if (!actions[action]) return io.err(`playerctl: unknown command '${action}'`);
      actions[action]();
    },

    async pacman(args, io) {
      const a = args;
      const isSyu = a.includes("-Syu") || a.includes("-Syyu") || (a.includes("-S") && a.includes("-y") && a.includes("-u"));
      const notRoot = "error: you cannot perform this operation unless you are root.";

      if (a[0] === "-Q" || a[0] === "-Qe") {
        const done = upgraded();
        const news = latestNews();
        const list = [...BASE_PACKAGES.filter(([p]) => !news.some((u) => u.pkg === p)), ...news.map((u) => [u.pkg, done.has(`${u.pkg}@${u.nw}`) ? u.nw : u.old])].sort((x, y) => x[0].localeCompare(y[0]));
        return io.out(list.map(([p, v]) => `${p} ${v}`).join("\n"));
      }
      if (!/^-[SRU]/.test(a[0] || "")) return io.err("error: no operation specified (use -h for help)");
      if (!isRoot()) return io.err(notRoot);
      if (!isSyu) {
        if (a[0].startsWith("-S") && !a[1]) return io.err("error: no targets specified (use -h for help)");
        return io.err(`error: target not found: ${a[a.length - 1]}`);
      }

      const mono = (text) => io.out(text, "text-ui-400 font-mono");
      io.out(":: Synchronizing package databases...");
      await io.sleep(300);
      for (const db of ["core", "extra", "multilib"]) {
        await io.sleep(400);
        mono(` ${db.padEnd(12)} ${bar(5, 5)} ${(Math.random() * 200 + 100).toFixed(0)} KiB  ${(Math.random() * 500 + 200).toFixed(0)} KiB/s 00:00`);
      }
      await io.sleep(200);
      io.out(":: Starting full system upgrade...");
      await io.sleep(300);

      const done = upgraded();
      const pending = latestNews().filter((u) => !done.has(`${u.pkg}@${u.nw}`));
      if (!pending.length) return io.out(" there is nothing to do");
      const total = pending.length;
      const totalSize = pending.reduce((acc, u) => acc + parseFloat(u.size), 0).toFixed(1);
      const summary = `Packages (${total}):\n${pending.map((u) => `  ${u.pkg}  ${u.old} -> ${u.nw}`).join("\n")}\n\nTotal Download Size:   ${totalSize} KiB\nTotal Installed Size:  ${totalSize} KiB`;
      io.print(<div className="text-ui-300 font-mono whitespace-pre">{summary}</div>, summary);
      await io.sleep(200);

      const answer = await ctx.ask({ prompt: ":: Proceed with installation? [Y/n] " });
      if (!["", "y", "yes"].includes(answer)) return io.err("error: The update has been aborted.");

      io.out(":: Retrieving packages...");
      await io.sleep(200);
      for (const u of pending) {
        mono(` ${u.pkg.padEnd(38)} ${bar(5, 5)} ${u.size.padStart(10)}  ${(Math.random() * 800 + 400).toFixed(0)} KiB/s 00:00`);
        await io.sleep(150);
      }
      await io.sleep(200);
      io.out(":: Processing package changes...");
      await io.sleep(200);
      for (let i = 0; i < total; i++) {
        mono(`(${i + 1}/${total}) upgrading ${pending[i].pkg}...`);
        await io.sleep(180);
      }
      await io.sleep(300);
      io.out(":: Running post-transaction hooks...");
      io.out("(1/2) Arming ConditionNeedsUpdate...", "text-ui-500");
      io.out("(2/2) Updating manpage index...", "text-ui-500");
      await io.sleep(300);
      io.out(" transaction completed successfully.", "text-green-400");
      io.out("─────────────────────────────────────", "text-ui-600");
      io.out(":: Changelog:", "text-ui-300 font-bold");
      markUpgraded(pending);
      for (const u of pending) {
        io.print(
          <div className="font-mono mt-1">
            <span className="text-ui-200 font-bold">{u.pkg}</span> <span className="text-ui-600">{u.old} → {u.nw}</span>
            {u.notes.map((n, i) => (
              <span key={i}>
                {"\n  "}
                <span className="text-ui-400">- {n}</span>
              </span>
            ))}
          </div>,
          `${u.pkg} ${u.old} -> ${u.nw}\n${u.notes.map((n) => `  - ${n}`).join("\n")}`
        );
      }
      ctx.notify({ title: "pacman", body: `${total} packages upgraded` });
    },

    yay(args, io) {
      if (isRoot()) return io.err(" -> Avoid running yay as root/sudo.");
      if (args[0] === "-Syu" || !args.length) io.out(":: Synchronizing package databases...\n:: Searching AUR for updates...\n there is nothing to do");
      else io.err(`error: target not found: ${args[args.length - 1]}`);
    },

    music: () => ctx.openApp("music"),
    about: () => ctx.openApp("about"),

    nsxiv(args, io) {
      const files = operands(args);
      if (!files.length) return io.err("Usage: nsxiv [-abcfhiopqrtvZ0] [-A FRAMERATE] [-e WID] [-G GAMMA] [-g GEOMETRY] [-N NAME] [-n NUM] [-S DELAY] [-s MODE] [-z ZOOM] FILES...");
      for (const f of files) {
        const path = resolve(f);
        const node = getNode(path);
        if (!node) return io.err(`nsxiv: ${f}: Error opening image`);
        if (node.type === "dir") {
          if ((realPath(path) === PHOTO_DIR || realPath(path).endsWith("/pictures")) && PHOTOS.length) return ctx.openApp("viewer", { index: 0, stamp: Date.now() });
          return io.err(`nsxiv: ${f}: Is a directory`);
        }
        if (!canRead(session, path)) return io.err(`nsxiv: ${f}: Permission denied`);
        const i = photoIndex(mediaName(path));
        if (i < 0) return io.err(`nsxiv: ${f}: Error opening image`);
        return ctx.openApp("viewer", { index: i, stamp: Date.now() });
      }
      io.err("nsxiv: no more files to display, aborting");
    },
    kate: (args) => ctx.openApp("kate", { path: args[0] ? resolve(args[0]) : null, dir: session.cwd, root: isRoot(), stamp: Date.now() }),
    files: (args) => ctx.openApp("files", { path: args[0] ? resolve(args[0]) : session.cwd, root: isRoot() }),
    terminal: () => ctx.openApp("terminal"),
    st: () => ctx.openApp("terminal"),

    "xdg-open"(args, io) {
      const arg = args[0];
      if (!arg) return io.err("xdg-open: file or URL argument missing");
      if (/^https?:\/\//.test(arg)) return window.open(arg, "_blank");
      const path = resolve(arg);
      if (!getNode(path)) return io.err(`xdg-open: file '${arg}' does not exist`);
      const error = openPath(path, { openApp: ctx.openApp, user: session.user });
      if (error) io.err(`xdg-open: ${error}`);
    },
  };

  return commands;
}
