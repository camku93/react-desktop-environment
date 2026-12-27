import config from "../../site.config.js";

export const PHOTO_DIR = `/home/${config.username}/pictures`;

export const PHOTOS = [
  { file: "example.jpg", width: 1920, height: 1280, size: 195911 },
].map((p) => ({
  ...p,
  src: `img/photos/${p.file}`,
  thumb: p.thumb ? `img/photos/${p.thumb}` : `img/photos/${p.file}`,
  path: `${PHOTO_DIR}/${p.file}`,
}));

export const photoIndex = (nameOrPath) => PHOTOS.findIndex((p) => p.file === nameOrPath?.split("/").pop());
