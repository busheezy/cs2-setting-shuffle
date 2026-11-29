# Settings Shuffle

A localhost control panel and a transparent 1920 x 1080 OBS browser source. The
sensitivity wheel uses 24 evenly spaced values, shuffles their positions each spin, and saves a CS2 config after the wheel stops. Executing the config applies the sensitivity and prints it in the console.

## Run locally

1. Install Node.js 22.12 or later.
2. To customize the sensitivity range, copy `.env.example` to `.env` and set the minimum and maximum.
   Both endpoints are inclusive. Use up to two decimal places and values
   between `0.01` and `100`.
   Set `SHUFFLE_DPI` to your mouse DPI for the wheel's eDPI readout. It defaults to 800.
3. On Windows, double-click **start.bat**. It installs the
   dependencies, builds the app, and runs the server in the same window. Keep
   that window open while using the app. Close it to stop the server.
   To start from a terminal, run `npm ci`, `npm run build`, then `npm start`.
4. Open the control panel at `http://127.0.0.1:5173`.
5. In OBS, add a Browser Source at `http://127.0.0.1:5173/overlay`. Set its
   width to `1920`, height to `1080`, and custom frame rate to `60`. Enable
   **Control audio via OBS** to mix the shuffle sound separately. Keep the
   source loaded between scenes if you want it to follow an ongoing shuffle.
   [OBS Browser Source settings](https://obsproject.com/kb/browser-source)

If you cloned the project with Git, double-click **update.bat**
to pull updates. Then use the start launcher to rebuild and run the app.

## Stream controls

Each shuffle marks one random wheel pocket with purple stripes. Landing on it
shows **Inverted Y** and writes `mouse_inverty true` to the generated config.
Other pockets write `mouse_inverty false`. The sensitivity stays positive.

- Press **Shuffle settings** in the control panel. On Windows, set
  `SHUFFLE_HOTKEY=F13` in `.env` to also shuffle while CS2 has focus. The app
  registers the shortcut itself. Use a letter, digit, or F1 through F24
  (except F12 and the execute key). Add modifiers with `+`, for example
  `SHUFFLE_HOTKEY=Alt+Shift+F8`. Leave the setting blank to disable hotkeys.
- When the overlay shows **Locked in**, the latest config is ready. **Download config**
  serves the same result. By default, the server writes to `output/setting-shuffle.cfg`.
  To save directly into the approved Windows CS2 installation, set this line in `.env`
  and restart the app:

  ```dotenv
  SHUFFLE_OUTPUT="C:\Program Files (x86)\Steam\steamapps\common\Counter-Strike Global Offensive\game\csgo\cfg\setting-shuffle.cfg"
  ```

  Direct output requires write access to that directory. Use the game's console to
  bind an unused key with `bind "F14" "exec setting-shuffle.cfg"`. Press it
  physically after the overlay locks. To use another key, change
  `SHUFFLE_EXECUTE_KEY` in `.env`, use the same key in the CS2 bind, and restart
  the app. The execute key defaults to F14 and accepts a letter, digit, or F1
  through F24. When hotkeys are enabled, the app observes that key and records
  confirmation for the latest ready config. With project-local output, copy the current
  config into CS2's cfg directory before pressing the bind.

## Audio credit

The wheel uses a trimmed excerpt of Maddy's CC0 recording
[Clicker sound](https://commons.wikimedia.org/wiki/File:Clicker_sound.ogg).

## Development checks

Run `npm run check`, `npm run lint`, and `npm run build`. Use
`npm run format` to format the project. Each shuffle visualization lives in
`src/lib/shuffles` and is selected by its event kind.
