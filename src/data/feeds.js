import config from "../../site.config.js";
import { UPDATES_LOG } from "./updates.js";

export const FEEDS = [
  { id: "main", title: config.name, url: `${config.url}/news.xml` },
];

const READ_KEY = "desktop-news-read";

export const articleId = (u) => `${u.pkg}@${u.nw}`;

export const ARTICLES = UPDATES_LOG.map((u) => ({
  id: articleId(u),
  feed: u.feed || FEEDS[0].id,
  date: u.date,
  tag: u.nw,
  title: u.title || `${u.pkg} ${u.old} → ${u.nw}`,
  author: u.author || config.name,
  link: u.link || config.url,
  body: u.body || u.notes.map((n) => `  - ${n}`).join("\n"),
})).sort((a, b) => (b.date || "").localeCompare(a.date || ""));

export function loadRead() {
  try {
    return new Set(JSON.parse(localStorage.getItem(READ_KEY)) || []);
  } catch {
    return new Set();
  }
}

export function saveRead(set) {
  try {
    localStorage.setItem(READ_KEY, JSON.stringify([...set]));
  } catch {}
}

export const unreadCount = () => {
  const read = loadRead();
  return ARTICLES.filter((a) => !read.has(a.id)).length;
};
