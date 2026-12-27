import { useEffect, useRef, useState } from "react";
import { FEEDS, ARTICLES, loadRead, saveRead } from "../../data/feeds.js";

const formatDate = (d) => (d ? new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "2-digit" }) : "      ");

function Bar({ children }) {
  return <div className="tui-bar px-1 shrink-0 truncate">{children}</div>;
}

function Keys({ keys, onPick }) {
  return (
    <div className="tui-bar px-1 shrink-0 flex flex-wrap gap-x-3">
      {keys.map(([key, label, action]) => (
        <button key={key} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(action)} className="hover:underline">
          <span className="font-bold">{key}</span>:{label}
        </button>
      ))}
    </div>
  );
}

export default function NewsReader({ onExit }) {
  const [read, setRead] = useState(loadRead);
  const [view, setView] = useState({ screen: "feeds", feed: null, article: null });
  const [cursor, setCursor] = useState({ feeds: 0, articles: 0 });
  const [message, setMessage] = useState("");
  const rootRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    rootRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => saveRead(read), [read]);

  useEffect(() => {
    listRef.current?.querySelector("[data-selected]")?.scrollIntoView({ block: "nearest" });
  }, [cursor, view.screen]);

  const articlesIn = (feedId) => ARTICLES.filter((a) => a.feed === feedId);
  const unread = (list) => list.filter((a) => !read.has(a.id)).length;
  const markRead = (ids) => setRead((prev) => new Set([...prev, ...ids]));

  const openArticle = (article) => {
    markRead([article.id]);
    setView((v) => ({ ...v, screen: "article", feed: article.feed, article }));
    setMessage("");
  };

  const nextUnread = () => {
    const next = ARTICLES.find((a) => !read.has(a.id) && a.id !== view.article?.id);
    if (!next) return setMessage("No unread items.");
    const feedArticles = articlesIn(next.feed);
    setCursor((c) => ({ feeds: FEEDS.findIndex((f) => f.id === next.feed), articles: feedArticles.indexOf(next) }));
    openArticle(next);
  };

  const back = () => {
    setMessage("");
    if (view.screen === "article") setView((v) => ({ ...v, screen: "articles", article: null }));
    else if (view.screen === "articles") setView({ screen: "feeds", feed: null, article: null });
    else onExit?.();
  };

  const listLength = view.screen === "feeds" ? FEEDS.length : articlesIn(view.feed).length;
  const key = view.screen === "feeds" ? "feeds" : "articles";

  const move = (delta) => setCursor((c) => ({ ...c, [key]: Math.max(0, Math.min(listLength - 1, c[key] + delta)) }));

  const open = (index = cursor[key]) => {
    if (!listLength) return;
    if (view.screen === "feeds") {
      setView({ screen: "articles", feed: FEEDS[index].id, article: null });
      setCursor((c) => ({ ...c, feeds: index, articles: 0 }));
    } else if (view.screen === "articles") {
      setCursor((c) => ({ ...c, articles: index }));
      openArticle(articlesIn(view.feed)[index]);
    }
  };

  const markAll = () => {
    if (view.screen === "feeds") markRead(articlesIn(FEEDS[cursor.feeds].id).map((a) => a.id));
    else markRead(articlesIn(view.feed).map((a) => a.id));
  };

  const reload = () => {
    setMessage("Reloading feeds...");
    setTimeout(() => setMessage(`Updated ${FEEDS.length} feeds.`), 700);
  };

  const action = (name) => {
    const actions = {
      quit: back,
      open: () => open(),
      next: nextUnread,
      markall: markAll,
      reload,
      browser: () => view.article && window.open(view.article.link, "_blank"),
      up: () => move(-1),
      down: () => move(1),
    };
    actions[name]?.();
  };

  const onKey = (e) => {
    const map = {
      q: "quit", Escape: "quit", Backspace: "quit", Enter: "open", ArrowRight: "open", l: "open",
      n: "next", A: "markall", r: "reload", R: "reload", o: "browser",
      j: "down", ArrowDown: "down", k: "up", ArrowUp: "up",
    };
    const a = map[e.key] || (e.ctrlKey && e.key === "c" ? "quit" : null);
    if (!a) return;
    e.preventDefault();
    if (view.screen === "article" && (a === "up" || a === "down")) {
      const el = listRef.current;
      if (el) el.scrollTop += a === "down" ? 20 : -20;
      return;
    }
    action(a);
  };

  const totalUnread = unread(ARTICLES);
  const feed = FEEDS.find((f) => f.id === view.feed);

  const row = (selected, onClick, content) => (
    <div
      key={content.key}
      data-selected={selected || undefined}
      onClick={onClick}
      className={`whitespace-pre cursor-pointer truncate ${selected ? "tui-selected" : "text-ui-300 hover:bg-accent-900/40"}`}
    >
      {content.text}
    </div>
  );

  let header;
  let body;
  let keys;

  if (view.screen === "feeds") {
    header = `news 2.36 - Your feeds (${totalUnread} unread, ${ARTICLES.length} total)`;
    body = FEEDS.map((f, i) => {
      const list = articlesIn(f.id);
      const u = unread(list);
      return row(i === cursor.feeds, () => open(i), {
        key: f.id,
        text: `${String(i + 1).padStart(4)} ${u ? "N" : " "}  (${u}/${list.length}) ${f.title}`,
      });
    });
    keys = [["q", "Quit", "quit"], ["ENTER", "Open", "open"], ["n", "Next Unread", "next"], ["r", "Reload", "reload"], ["A", "Mark All Read", "markall"]];
  } else if (view.screen === "articles") {
    const list = articlesIn(view.feed);
    header = `news 2.36 - Articles in feed '${feed.title}' (${unread(list)} unread, ${list.length} total) - ${feed.url}`;
    body = list.map((a, i) =>
      row(i === cursor.articles, () => open(i), {
        key: a.id,
        text: `${String(i + 1).padStart(4)} ${read.has(a.id) ? " " : "N"}  ${formatDate(a.date)}  ${a.title}`,
      })
    );
    keys = [["q", "Back", "quit"], ["ENTER", "Open", "open"], ["n", "Next Unread", "next"], ["A", "Mark All Read", "markall"]];
  } else {
    const a = view.article;
    header = `news 2.36 - Article '${a.title}' (${unread(ARTICLES)} unread, ${ARTICLES.length} total)`;
    body = (
      <div className="whitespace-pre-wrap text-ui-300">
        <div><span className="text-ui-500">Feed: </span>{feed.title}</div>
        <div><span className="text-ui-500">Title: </span><span className="text-ui-200 font-bold">{a.title}</span></div>
        <div><span className="text-ui-500">Tag: </span>{a.tag}</div>
        <div><span className="text-ui-500">Author: </span>{a.author}</div>
        <div><span className="text-ui-500">Date: </span>{a.date ? new Date(a.date + "T12:00:00").toDateString() : "unknown"}</div>
        <div><span className="text-ui-500">Link: </span><a href={a.link} target="_blank" rel="noreferrer" className="underline hover:text-ui-100">{a.link}</a></div>
        <div className="mt-3">{a.body}</div>
      </div>
    );
    keys = [["q", "Back", "quit"], ["o", "Open in Browser", "browser"], ["n", "Next Unread", "next"]];
  }

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      onKeyDown={onKey}
      className="flex flex-col flex-1 min-h-0 h-full outline-none font-mono text-sm"
    >
      <Bar>{header}</Bar>
      <div ref={listRef} className="term-scroll flex-1 min-h-0 overflow-y-auto py-1">
        {body}
      </div>
      <div className="shrink-0 text-ui-400 min-h-[1.25em]">{message}</div>
      <Keys keys={keys} onPick={action} />
    </div>
  );
}
