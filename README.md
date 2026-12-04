# Settings Shuffle

A localhost control panel and a transparent 1920 x 1080 OBS browser source. The
sensitivity wheel uses 24 evenly spaced values, shuffles their positions each spin, and saves a CS2 config after the wheel stops. Executing the config applies the sensitivity and prints it in the console.

## Quick start on Windows

1. Install Node.js 22.12 or later and CS2 through Steam.
2. Plug in a Pico already running the Pico Troll RP firmware. Close Pico Troll
   Companion and any serial monitor using it.
3. Pull the latest project with **update.bat**, then double-click **start.bat**.
   The launcher installs dependencies, finds CS2 (including other Steam library
   drives), creates a private GSI token, installs the GSI config, and builds and
   starts the app. No COM number, device serial number, token, or game path needs
   to be entered.
4. Restart CS2 after the first setup. Run this once in its console:

   ```text
   bind "F13" "exec setting-shuffle.cfg"
   ```

5. Open `http://127.0.0.1:5173`. Keep the launcher window open while playing.
6. In OBS, add a Browser Source at `http://127.0.0.1:5173/overlay`, sized
   `1920` by `1080` with custom frame rate `60`. Enable **Control audio via OBS**
   and keep the source loaded between scenes.
   [OBS Browser Source settings](https://obsproject.com/kb/browser-source)

The app detects the Pico again every round, so changing USB ports or COM numbers
needs no reconfiguration. If several matching Picos are connected, unplug the
extras. A missing Pico does not prevent the app from starting: connect it before
the next round. Automatic detection supports Windows and the existing Pico Troll
firmware with both USB console and data interfaces enabled. A blank or differently
configured Pico needs that firmware first.

Setup only writes this app's GSI config in the detected CS2 cfg directory; spins
write `setting-shuffle.cfg` there. If setup reports access denied, give your
Windows account write access to that cfg directory and rerun the launcher.

To customize sensitivity or DPI, edit the automatically created `.env`. Defaults
are sensitivity `0.5`?`5` and `800` DPI. Sensitivity bounds accept up to two decimal
places between `0.01` and `100`. Preserve the generated token and output setting.
For terminal use: `npm ci`, `npm run setup`, `npm run build`, then `npm start`.

## Updates through Git

Keep using **update.bat** to pull changes, then **start.bat** to rebuild and run.
The launcher runs setup each time, preserves the local GSI token and preferences,
and refreshes the detected CS2 output path. Each person's ignored `.env` is created
locally; no COM settings, tokens, or machine-specific paths need to be committed
or shared. The GSI file is only rewritten when its content changes.

If an older setup has `PICO_PORT` or `SERIAL_OF_PICO` filled in, those explicit
advanced overrides remain respected. Clear them once to use automatic detection.
New installations use automatic detection by default.

## Stream controls

Each shuffle marks one random wheel pocket with purple stripes. Landing on it
shows **Inverted Y** and writes `mouse_inverty true` to the generated config.
Other pockets write `mouse_inverty false`. The sensitivity stays positive.

- Press **Shuffle settings** in the control panel. On Windows, set
  `SHUFFLE_HOTKEY=F15` in `.env` to also shuffle while CS2 has focus. The app
  registers the shortcut itself. Use a letter, digit, or F1 through F24
  (except F12 and the execute key). Add modifiers with `+`, for example
  `SHUFFLE_HOTKEY=Alt+Shift+F8`. Leave the setting blank to disable hotkeys.
- When the overlay shows **Locked in**, the latest config is ready. **Download config**
  serves the same result. Round-triggered spins automatically send F13 through the
  Pico. Manual button/hotkey spins still require pressing the execute key yourself.
- To use a different execute key, change `SHUFFLE_EXECUTE_KEY` in `.env`, update
  the CS2 bind, and restart the app. Pico execution supports F1 through F24.
  The shuffle hotkey must use a different key.

## Automatic rounds with Pico

The app accepts authenticated CS2 Game State Integration updates at
`http://127.0.0.1:5173/api/gamestate`. It spins once during each live match round's
freeze time, including when first connected during freeze time. Warmup and
spectating another player do not trigger spins. The existing Pico Troll RP
firmware already accepts the newline-terminated `f13` command at 115200 baud;
no firmware changes are required.

The launcher handles GSI installation and configuration. Advanced overrides remain
available in `.env`: `PICO_PORT` selects a specific COM port, while `SERIAL_OF_PICO`
selects a device by serial number. Leave both blank for automatic detection.
Automatic detection accepts both the original `2E8A:101F` USB ID and the
CircuitPython Pico ID `239A:80F4`. Existing settings containing `2E8A` and `101F`
also accept both IDs, so upgrading CircuitPython needs no settings change.
Other `SERIAL_VENDOR_ID` and `SERIAL_PRODUCT_ID` values select an exact USB ID.

After the roughly nine-second spin, the app saves the config and sends F13.
Execution is skipped if the foreground window is not titled `Counter-Strike 2`,
GSI has been silent for over five seconds, or the round has ended or changed.
A skipped or failed execution is shown in the control panel and is not retried;
the saved config remains available for manual execution. Manual button/hotkey
spins retain manual execution. The Pico is reopened for each automatic execution,
so a reconnected device can be used on the next round.

“Sent F13 via Pico” reports serial delivery, not confirmation from CS2. The
existing firmware sends no acknowledgement. The integration uses GSI and USB
keyboard input; it does not access game processes or memory.

## Audio credit

The wheel uses a trimmed excerpt of Maddy's CC0 recording
[Clicker sound](https://commons.wikimedia.org/wiki/File:Clicker_sound.ogg).

## Development checks

Run `npm run check`, `npm run lint`, and `npm run build`. Use
`npm run format` to format the project. Each shuffle visualization lives in
`src/lib/shuffles` and is selected by its event kind.
