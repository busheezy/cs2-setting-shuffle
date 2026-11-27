# Settings Shuffle

A localhost control panel and a transparent 1920 x 1080 OBS browser source. The
sensitivity wheel uses 24 evenly spaced values, shuffles their positions each spin, and saves a one-line CS2 config after the wheel stops.

## Run locally

1. Install Node.js 22.12 or later and run `npm ci`.
2. Copy `.env.example` to `.env` and set the minimum and maximum sensitivity.
   Both endpoints are inclusive. Use up to two decimal places and values
   between `0.01` and `100`.
3. Run `npm run dev` or build with `npm run build` and run `npm start`.
4. Open the control panel at `http://127.0.0.1:5173`.
5. In OBS, add a Browser Source at `http://127.0.0.1:5173/overlay`. Set its
   width to `1920`, height to `1080`, and custom frame rate to `60`. Enable
   **Control audio via OBS** to mix the shuffle sound separately. Keep the
   source loaded between scenes if you want it to follow an ongoing shuffle.
   [OBS Browser Source settings](https://obsproject.com/kb/browser-source)

## Stream controls

- Press **Shuffle settings** or run `.\scripts\shuffle-hotkey.ps1` from a
  separate PowerShell window and press **F13**. The helper uses a
  Windows-registered hotkey to send a local HTTP request. It works with CS2
  focused and sends no simulated input. Close the helper window to release the
  key. [Windows RegisterHotKey](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-registerhotkey)
- Customize the shortcut with
  `.\scripts\shuffle-hotkey.ps1 -Key F8 -Modifiers Alt,Shift`. The helper
  accepts letters, digits and F1 through F24 (except F12 and F14), plus Alt, Control and Shift.
- When the overlay shows **Locked in**, the latest config is ready. **Download config**
  serves the same result. By default, the server writes to `output/setting-shuffle.cfg`.
  To save directly into the approved Windows CS2 installation, set this line in `.env`
  and restart the app:

  ```dotenv
  SHUFFLE_OUTPUT="C:\Program Files (x86)\Steam\steamapps\common\Counter-Strike Global Offensive\game\csgo\cfg\setting-shuffle.cfg"
  ```

  Direct output requires write access to that directory. Use the game's console to
  bind an unused key with `bind "F14" "exec setting-shuffle.cfg"`. Press it
  physically after the overlay locks. The helper observes F14 without registering it as a global hotkey, and the control panel records it as your confirmation for the latest ready config. With project-local output, copy the current
  config into CS2's cfg directory before pressing the bind.

## Audio credit

The wheel uses a trimmed excerpt of Maddy's CC0 recording
[Clicker sound](https://commons.wikimedia.org/wiki/File:Clicker_sound.ogg).

## Development checks

Run `npm run check`, `npm run lint`, and `npm run build`. Use
`npm run format` to format the project. Each shuffle visualization lives in
`src/lib/shuffles` and is selected by its event kind.
