# React Desktop Environment

![Screenshot](docs/screenshot.png)

This is a website that looks and works like a Linux desktop, made with React and Tailwind CSS. If you have ever used Cinnamon, then the desktop will be somewhat familiar. You have a start menu, icons, and windows that you can drag, resize and snap. On a phone it's more like GNOME.

There's also a terminal with its own file system and users, and it has most of the Linux commands you would normally use.

It's a blank template, so the song, picture and news in it are only examples. Swap them out with your own stuff.

## Installation

You will need [Node.js](https://nodejs.org) 22 or newer. In this folder, run:

```
npm install
npm run dev
```

Then go to http://localhost:5173 in your browser. For the phone version, turn on the phone view in your browser's dev tools and refresh.

`npm run build` makes a `dist` folder, which is what you upload to your web host.

## Customization

Most of the settings are in `site.config.js`:

- **name, title, description, url:** your site's name, and what people see in the browser tab and when they share a link.
- **os, hostname:** what the terminal calls your system.
- **username:** who your visitors are logged in as. It's also the name of their home folder, so stick to lowercase letters and numbers.
- **kernel, kernelVersion:** what you see in `uname`, `pacman` and the system files, like `linux` and `6.9.3-arch1`.
- **color:** the highlight color. It's gray by default, but any [Tailwind color](https://tailwindcss.com/docs/colors) works, like `blue`, `emerald` or `rose`.
- **gray:** the shade of gray for everything else. You can use `neutral`, `zinc`, `slate`, `gray` or `stone`.
- **logo, favicon, icons:** these are emojis, except for the start button and the disc in the music player. If you'd rather use your own images, put them in `public/img` and write where they are, like `"img/logo.svg"`. The `icons` can also be [Font Awesome](https://fontawesome.com/search?ic=free) names, like `"fa-house"`.
- **wallpaper:** blank by default. Pictures go in `public/img`, same as the icons.
- **effects:** the noise and lines that make it look like an old monitor. `false` turns them off.
- **apps:** what's on the desktop and in the start menu. Delete a line to get rid of an app. A line with a `path` opens a folder, and one with an `href` opens another website. `menuOnly` means it's only in the start menu.
- **neofetch:** what you see when you run `neofetch` or `fastfetch`, and in System Info. Fill in what you want and delete the rest. `Uptime` and `Font` can be `"auto"`, which shows the real one.

Everything else is in `src/data`:

- **songs.js:** your music. The MP3s go in `public/audio`. `lyrics` adds a Lyrics button, so leave it empty for songs that don't have any.
- **photos.js:** your pictures, which go in `public/img/photos`. You have to write the width and height for each one. For really big ones, add a smaller version with `thumb: "small.jpg"`.
- **updates.js:** the news. These show up in RSS News, and also when someone runs `pacman -Syu`.
- **filesystem.js:** all of the files and folders in the terminal.

Songs and pictures also have a `size`, which is the file size in bytes. It's optional.

The About window is just this README, so write your own once you have your site set up.

### Updating your site

Your visitors' files are saved in their browser, so they won't see your new ones right away. After changing your songs, pictures, apps, `filesystem.js` or any of the system names, raise the `version` number in `site.config.js`. Just know that this resets whatever they changed.

### Adding an app

1. Make your app in `src/components/apps`.
2. Add it to `APPS` in `src/data/apps.js`, and add its window size to `WINDOW_SIZES`.
3. Add a `case` for it in `src/components/desktop/Desktop.jsx` and `src/components/mobile/GnomeShell.jsx`. The first one is for the desktop and the other is for phones.
4. Add it to `apps` in `site.config.js`.

To open it from the terminal too, add a command for it in `src/terminal/commands/apps.jsx`, then add its name to `src/terminal/manual.js`. Copying one that's already there is a good place to start.

## Keys

| Key | What it does |
| --- | --- |
| `Ctrl+Alt+T` | Open a terminal |
| ``Alt+` `` | Switch windows |
| `Ctrl+X` / `Ctrl+C` / `Ctrl+V` | Cut, copy or paste files |
| `Ctrl+A` | Select everything |
| `Ctrl+H` | Show hidden files |
| `F2` | Rename |
| `Del` | Move to the trash |

Drag a window to the top or the sides of the screen to snap it. When you have a picture open, the arrow keys go to the next or previous one, and scrolling zooms in and out.

## Users

Everyone is logged in as `guest`, unless you changed the `username`. There's no password, so if `sudo` asks for one, just press Enter. You can make more users in the terminal with `sudo useradd -m name`.

None of this is real security. It all runs in the browser, so don't put anything private in here.

## License

This is free software under the [GPL-3.0](LICENSE). The button icons are from [Font Awesome](https://fontawesome.com), and the example song is from the [Open Goldberg Variations](https://archive.org/details/OpenGoldbergVariations), which is public domain.
