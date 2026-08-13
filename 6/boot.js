// Emscripten module bootstrap

// Substituted by the Makefile (REMOTE/REMOTE_BASE_URL) at copy time. Empty
// string when REMOTE is not set, in which case Module.locateFile below is a
// no-op and index.wasm/index.data load from next to index.html as usual.
// The same value is read directly by src/web/WebBgm.cpp's EM_JS fetch for
// lazily-loaded BGM tracks.
var TH06_REMOTE_BASE_URL = "https://cdn.jsdelivr.net/gh/xpbl/th-bin/6";

var th06Saves = { available: false, reason: "" };

var Module = {
  canvas: document.getElementById("canvas"),

  locateFile: TH06_REMOTE_BASE_URL
    ? function (path) {
        return TH06_REMOTE_BASE_URL + "/" + path;
      }
    : undefined,

  preRun: [
    function () {
      try {
        FS.mkdir("/game");
      } catch (e) {}
      try {
        FS.mkdir("/game/save");
      } catch (e) {}

      // None of this may be fatal. The game is perfectly playable without
      // persistence.
      try {
        FS.mount(IDBFS, {}, "/game/save");
      } catch (e) {
        th06Saves.reason = String((e && e.message) || e);
        console.warn("th06: saves unavailable:", th06Saves.reason);
        return;
      }

      addRunDependency("idbfs");

      var settled = false;
      var finish = function (err) {
        if (settled) {
          return;
        }
        settled = true;
        if (err) {
          th06Saves.reason = String((err && err.message) || err);
          console.warn("th06: saves unavailable:", th06Saves.reason);
        } else {
          th06Saves.available = true;
        }
        removeRunDependency("idbfs");
      };

      // If the IndexedDB open never settles, start anyway rather than hang.
      setTimeout(function () {
        finish("timed out opening IndexedDB");
      }, 5000);

      FS.syncfs(true, finish);
    },
  ],

  onRuntimeInitialized: function () {
    var b = document.getElementById("start");
    if (!b) {
      return;
    }
    b.textContent = "click to start";
    b.disabled = false;
    b.onclick = function () {
      b.remove();
      Module.canvas.focus();

      // Before the alert, so the audio device is unpaused inside the gesture
      // rather than after a modal has eaten it.
      Module._th06_web_start();

      if (!th06Saves.available) {
        alert(
          "Saving is unavailable in this browser.\n\n" +
            "The game will play normally, but high scores, replays and " +
            "settings will not be kept.\n\n" +
            "This usually means site data is blocked for this page. " +
            "(" +
            (th06Saves.reason || "unknown reason") +
            ")",
        );
      }
    };
  },
};
