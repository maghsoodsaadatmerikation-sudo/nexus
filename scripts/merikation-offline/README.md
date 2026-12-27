# MERIKATION English offline

From the repository root, run `python3 scripts/merikation-offline/build.py` in a clean working directory. It writes MERIKATION_English_Offline_v15.html in the current directory. Open that file directly in a browser. No server, model or network is needed for use. This optional build is separate from the public Studio site.

Run `python3 scripts/merikation-offline/test_browser.py` in the same directory with Playwright and Chromium installed. Set CHROMIUM to a browser executable path if needed.

Device memory stores a single plain-text copy of the active English Text block in browser local storage after confirmation. The copy includes additions and accepted corrections. Questions, chat replies and undo history are omitted. Loading requires confirmation and starts a new block. Clear chat and Delete saved copy have separate effects. Neither removes exported files.

Storage for local HTML files can depend on the browser and file location. Use Export .txt to keep a portable copy. Open .txt loads the file as notes after preview. Avoid shared profiles for private notes.
