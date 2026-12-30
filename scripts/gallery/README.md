# Retaking the gallery pictures

Takes the Sidecar desktop and side panel pictures in the README's gallery, from the real
extension in a real Chrome, against the [editor lab](../../lab/README.md)'s own relay and
Blossom server. Retake them when Sidecar's composer changes, so the gallery does not show an
older version.

    SIDECAR_ROOT=/path/to/sidecar node scripts/gallery/shoot.js
    SIDECAR_ROOT=/path/to/sidecar node scripts/gallery/shoot.js menus countdown
    SIDECAR_ROOT=/path/to/sidecar node scripts/gallery/shoot.js --write

Point `SIDECAR_ROOT` at a checkout of the version to show, usually Sidecar's `main`. With no
names every group is shot, three browsers at a time, in about a minute; an unknown name lists
the groups. The pictures go to `results/gallery/` (git ignores it; `GALLERY_OUT` moves it).
Look at them there, then run again with `--write` to copy them into `docs/gallery/sidecar/`.
Nothing is copied when a group fails.

It needs `cwebp` (`brew install webp`), and the network once, to fetch the three Unsplash
photos credited in the README. The browsers themselves reach nothing outside the machine.

- `shoot.js` runs the groups, closes every browser, cuts and converts the pictures.
- `shots.js` has one function per group: what is typed and pressed, and what is shot.
- `session.js` starts Sidecar against the lab and holds the shared helpers.
- `invoice.js` makes the Lightning invoice in the preview, with a made-up payment hash.

Not covered: `panel-check-my-note.webp`, `panel-compose-menu.webp`, and the Zap Cooking and iOS
pictures. Those are still taken by hand.
