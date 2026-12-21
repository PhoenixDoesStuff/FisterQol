This repository was originally by jaxonb423, so it most likely wont get many updates anymore.

# FisterQoL

A quality-of-life mod for [Fister](https://fister.fun): HUD, crosshair, camera, audio, performance, clips, music, outfits, pets, custom themes with a point-and-click **UI editor**, the **Dark**, **Track Day**, **macOS style** and **Notebook Club** and **Pixel Quest** built-in themes and a Shimeji-style **desktop buddy** (Bisty by default, or your own pictures for each action). Everything lives in the game's Settings under the **QoL** tab.

Downloads for every version, browser and Steam, are on the [Releases](https://github.com/PhoenixDoesStuff/FisterQol/releases) page.

## Install (browser)

1. Install [Tampermonkey](https://www.tampermonkey.net/).
2. Open **[FisterQoL.user.js](https://raw.githubusercontent.com/PhoenixDoesStuff/FisterQol/main/FisterQoL.user.js)** and click Install.
3. Disable any older FisterQoL scripts so only this one is enabled.
4. Open fister.fun. The first launch downloads the QoL runtime once (about 1.2 MB); later launches use the saved copy.

Tampermonkey checks this repo for updates automatically.

## TikTok / Wide clip versions

The clip editor shows **TikTok** and **Wide** buttons when a clip comes in both shapes. When the game only gives you one, FisterQoL adds the button for the other, in the editor and on the clip cards in the Clips list.

- The first time you pick the missing version, QoL plays the clip through once to make it, so it takes as long as the clip (about 30 seconds). A progress bar covers the preview while it works. Keep the tab open.
- After that it's saved on your device and opens straight away. Saved versions are cleared after 8 days (the game keeps clips for 7), or with **Forget made versions**.
- **TikTok from a wide clip:** crops the middle to fill the screen (default), or shows the whole screen with blurred bars. Change it under Settings → General → Clips → *TikTok version of wide clips*.
- **Wide from a tall clip:** cuts away the blurred bars (and the game's "fister.fun" line under the picture), so you get the full screen back.
- Captions, voices, music, Download and Share all use the version you picked.
- Turn it off with *Add TikTok / Wide buttons in the clip editor* in the same place.

## The QoL tab in the clip editor

Open a clip in the clip editor and pick the **QoL** tab next to Cut / Text / Sound.

- **Thumbnail:** scrub to a frame and press *Use this frame*; it shows on the clip's card (on this device).
- **TikTok framing:** on the TikTok version of a wide clip, press *Edit framing* and drag the box left or right at different moments. The crop glides between the points so it follows the action.
- **Stickers:** any FisterQoL emoji or Fister emote (searchable), or your own picture (PNG, JPG, GIF, WebP). Drag to move, scroll to resize, set when it starts and ends.
- **QoL overlays:** with Settings → General → Clips → *QoL overlays are* set to **Editable in the clip editor** (the default), QoL records the input display, timer, FPS, crosshair and music player next to each clip instead of burning them into the video. In the editor you can drag, resize, hide or re-time them. They start where your QoL clip layout puts them. Clips the game posts to Discord by itself don't have them; Download or Share from the editor to include them. Needs Chrome or Edge.
- **Fight moments:** while you play, QoL notes your KOs, parries, air kicks and hits. In the editor they show on a **Fights** lane under the timeline (click one to jump there), with **‹ KO / KO ›** buttons and a list. One click adds **Replay every KO**, **Slow-mo every KO** or **Replay every parry**. Works on clips saved with 2.3.2 or newer.
- **Instant replay presets:** *Quick* (1 s at half speed), *Classic* (2 s at half speed, zoomed in a little) and *Dramatic* (3 s at quarter speed, zoomed in), ending just after the playhead.
- **Slow-mo, speed-up and instant replay:** mark the moments, then *Make a new clip with these*. Because the length changes, it's saved as a new clip (marked *QoL edit*) in your Clips list, on this device. Cuts, shape, framing, stickers and overlays carry over; add captions and sounds to the new clip.

Download, Share and the editor's export use the finished version with your stickers and overlays. The first time, QoL plays the clip through once to make it.

## Built-in themes

Settings → QoL → Customization → **Built-in theme**:

- **Dark:** works like the Dark Reader browser extension's Dynamic mode. Every colour in the game's menus is converted: backgrounds go dark (#181a1b), text goes light (#e8e6e3), and hues are kept, so a green button stays green, just darker. It reads the game's own styles (and colours set in style attributes), so new screens go dark too. Images and the 3D world are left alone.
- **Track Day:** bright racing-menu style: green header bars, white cards, chunky green buttons.
- **macOS style (light / dark):** frosted translucent windows, centred titles with red, yellow and green buttons on the left, the system font, a blue accent, segmented-control tabs and dark HUD-style QoL overlays. Inspired by the Mac look; no Apple logos or artwork.

- **Notebook Club (Sunny / Candy / Lavender / Emerald):** cosy visual-novel-menu style: notebook-paper windows with soft polka dots, ribbon title bars, rounded pastel buttons, name-tag section headers and dialogue-box notifications. Sunny is coral, Candy is pink, Lavender is purple with bookish serif headings, Emerald is green.

- **Pixel Quest:** retro RPG menus: black boxes with thick white pixel borders, a blocky monospace font, yellow for whatever is selected with a little arrow cursor, chunky segmented gauges and boxed-text notifications.

All of them are also templates in Theme Creator, so you can copy one and tweak it.

## UI editor

QoL → Customization → **UI editor** (or **Ctrl+Shift+F8** anywhere, including in a match) lets you restyle any part of the game without writing CSS.

- **Pick a part** and point at it, or choose one from the list (Health bar, Health bar fill, Crosshair, Kill feed, Ping, Round timer, Killstreak counter and more). Scroll while pointing to go to a bigger or smaller part. In a match, press Esc first: the pause menu steps aside while you point, and **H** brings it back if you want to edit the menu itself.
- For the part you picked: text, background and glow colours, a background picture (cover, fit, stretch or tile), border and rounding, scale, position, rotation, opacity, hiding it, font, text size and bold, and replacing its text.
- **Stick text or images on it**, or choose **Anywhere on screen** to place them over the game. Drag the pink ✥ handle to move a part.
- Parts that are hidden right now (the health bar outside a match, say) can be shown while you edit them.
- Edits are saved into a custom theme (your active one, or a new "My UI"), so you can share them like any other theme from **Theme creator**. **Save** keeps them, **Cancel** throws away what you changed since opening. Ctrl+Shift+F9 still turns custom themes off if something goes wrong.

## Themes in the Clips window

Track Day, the three-colour gradient, and the Midnight and Neon Arcade templates in Theme Creator style the Clips list and the clip editor, including the game's newer window style. Themes you made from an unchanged Midnight, Neon Arcade or Track Day template are upgraded automatically; themes you've edited are left as they are.

## Desktop buddy

Settings → QoL → Customization → **Desktop buddy**. A little desktop pet that lives on top of the game, a bit like Shimeji: it walks around, sits down, dozes off when you leave it alone, hops, climbs up the sides of the screen and crawls along the top. Drag it, throw it (throw it hard at a side and it may grab on), or click it to pet it. **Call buddy** drops in another copy (up to 30); **Remove copies** clears them and keeps the original. Copies go away when you reload.

It's Bisty by default. Pick **Custom images** to use your own pictures, one per action. Every one is optional except Idle, and an action without a picture uses the one listed next to it:

| Action | When it shows | Without a picture, uses |
|---|---|---|
| Idle | Standing around | (required) |
| Walk | Walking along the bottom | Idle |
| Sit | Sitting down for a rest | Idle |
| Sleep | Dozing off after a while with nothing to do | Sit |
| Ascend | Going up: hopping, or thrown upwards | Mid-air |
| Mid-air | The top of a jump | Idle |
| Fall | Coming down | Mid-air |
| Thrown | Tumbling after a hard throw | Mid-air |
| Land | Right after landing | Idle |
| Held | Being dragged | Mid-air |
| Climb | Climbing a side of the screen | Walk (turned on its side) |
| Ceiling | Crawling along the top | Climb (or Walk, upside down) |
| Pet | Right after you click it | Idle |

- PNG, GIF, WebP, JPEG and SVG all work. **Animated GIFs, WebPs and PNGs always loop**, even ones saved to play only once.
- Pictures should face right; tick *My pictures face left* if yours face left.
- Pictures drawn for an action are shown as they are; a picture standing in for another action gets a bit of squash, wobble and tilt so it still looks alive.
- Pictures are saved in your browser. An image imported before 2.4.3 becomes the Idle picture.

## Plugins

FisterQoL works with [Fister Plugin Manager](https://github.com/jaxonb423/fister-plugin-manager), a separate userscript for installing community plugins. With both installed, QoL loads the game and adds the Plugin Manager's hooks too (QoL 2.3.6 or newer); the Plugins tab sits next to the QoL tab.

You can also install FisterQoL itself from the Plugin Manager instead of Tampermonkey: + Add plugin → Browse the catalog → **Fister QoL — Browser**, then reload the game. Use one or the other, not both.

## How it's split

| File | What it is |
|---|---|
| `FisterQoL.user.js` | The small userscript (~38 KB). Small on purpose, so it loads before the game starts. |
| `dist/fisterqol-bundle-<version>-<fingerprint>.json` | The QoL runtime, code parser and Bisty. Downloaded once, checked against the SHA-256 fingerprint built into the userscript, then cached. |

If the runtime can't be downloaded or doesn't match, that launch runs without QoL and shows a notice; it tries again next time.

## Publishing an update

Every version is published as a [GitHub Release](https://github.com/PhoenixDoesStuff/FisterQol/releases) with both the browser and the Steam version attached:

1. `node tools/build-bundle.js <version>` makes the new `dist/` file and points `FisterQoL.user.js` at it (with the higher `@version`). Commit and push both: Tampermonkey updates from `main`.
2. In [fister-plugin-manager](https://github.com/PhoenixDoesStuff/fister-plugin-manager), `sh steam/release.sh <launcher version>` publishes a Steam launcher that carries the new FisterQoL.
3. `sh tools/release.sh` publishes the release here, tagged `v<version>`, with `FisterQoL.user.js`, its `dist/` bundle and the Steam launcher (Windows and Linux). It stops if the Steam launcher carries a different FisterQoL version.

Old `dist/` files can be removed once players have updated.

## Licenses

Third-party code included in the runtime is listed in [`licenses/`](licenses/).
