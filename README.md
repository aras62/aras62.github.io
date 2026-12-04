# aras62.github.io (new version)

Personal page of Amir Rasouli. Plain HTML/CSS/JS, no build step.

## Preview locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Files

| File | What it is |
| --- | --- |
| `index.html` | All page content (bio, focus, research cards, datasets) |
| `css/style.css` | Styles |
| `js/bot.js` | The little robot's drawing (same robot as the ICRA 2027 RRL workshop page) |
| `js/name-bot.js` | The robot that builds the name, fixes its mistakes, and repairs letters visitors knock over |
| `js/scenes.js` | The looping animations in the focus panel and research cards |
| `img/amir.jpg` | Portrait (rotated, cropped, location and camera metadata removed) |
| `img/logo.svg`, `img/logo.png` | AR monogram, red outline (Canadian flag red, #D52B1E) with a transparent inside: the A's right leg is the R's stem, and the A's crossbar runs on into the R's bowl |
| `favicons/favicon.svg` | Browser-tab icon (the monogram, with slightly heavier lines, on a rounded white tile); the PNG/ICO sizes in `favicons/` are rendered from it |
| `favicons/icon-square.svg` | Same tile with square corners, the source for the Apple and Windows icons (those systems round the corners themselves) |

## Common edits

- **Text and links:** edit `index.html`. Each research card is one `<article class="card">`.
- **Robot's own surprise knock-overs:** in `js/name-bot.js`, `AUTO.limit` (default 3 per visit, 0 turns them off).
- **Swap an animation for a real video or image:** replace the card's `<svg ... data-scene="...">` with
  ```html
  <video class="card-media" src="media/pedestrian.mp4" autoplay muted loop playsinline></video>
  ```
  or `<img class="card-media" src="media/figure.jpg" alt="...">`. Use `focus-media` styling the same way for the top panel. Keep clips short (5–10 s), muted, and under ~3 MB.
- **After changing CSS/JS**, bump the `?v=2` in the `<link>`/`<script>` tags so browsers fetch the new file.

## Deploying

Replace the contents of the `aras62.github.io` repository with this folder and push. The old `css/custom.css`, Bootstrap/jQuery links and `img/amir_photo.JPG` are no longer used. The old photo still has GPS location in its metadata, so deleting it from the repository is a good idea.
