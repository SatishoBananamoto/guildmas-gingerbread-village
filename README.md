# Gingerbread Village

An interactive, snow-covered gingerbread village built with Three.js and made with **Factory Workstreams** for **#Guildmas**. It starts after dark; you can bring up the sun, follow the peppermint railway, and light the windows of each of the six houses.

**Live site:** https://satishobananamoto.github.io/guildmas-gingerbread-village/

## Screenshots

| Desktop (night) | Mobile (day) |
| --- | --- |
| ![Desktop view at night](./screenshots/desktop-night.png) | ![Mobile view during the day](./screenshots/mobile-day.png) |

## Preview locally

From the repository root, run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Visit `http://127.0.0.1:8000/`. Use an HTTP server rather than opening `index.html` directly. The site needs a WebGL 2 browser and a network connection to load the pinned Three.js module from jsDelivr. The scene artwork is generated in code.

## Explore

- Drag on the village with a mouse or finger to orbit. With the village canvas focused, use the arrow keys. Select **Reset view** or press **Home** while focused to return to the starting view.
- Click or tap a house, or activate its button below the village, to toggle its window lights and get a wave.
- Choose **Day** or **Night** to change the sky and lighting.
- If your system requests reduced motion, the village stays still except when you interact. The windows still work.

## Host the static page

Serve the repository root as a static website. There are no build or install steps. The relative asset links work when the page is served under a path, as on a GitHub Pages project site.
