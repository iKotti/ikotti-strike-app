// ikotti Strike as a program of its own. It shows the live game, so a new version of the game never needs a new download. Without the menu of a browser
// no shortcut (Ctrl+W, D, T, N ...) can close or leave the game any more: every key belongs to the player.
const { app, BrowserWindow, Menu, net, session, shell } = require('electron');
const path = require('node:path');

const SITE = 'https://ikotti-strike-alsf.onrender.com', MARK = 'id="scrTitle"' /* stands in the page of the game, but not in the waiting page of the host */, MAC = process.platform === 'darwin';
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), ours = (url) => { try { return new URL(url).origin === SITE; } catch { return false; } };
let win = null, busy = false;

app.userAgentFallback += ' IkottiStrikeDesktop/' + app.getVersion(); // the page shows ÇIKIŞ instead of the download button (public/js/desktop.js)
app.commandLine.appendSwitch('force_high_performance_gpu'); // laptops with two graphics chips: the fast one
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.setAppUserModelId('com.ikotti.strike');

// the server sleeps when nobody plays: wait until the game itself answers, then show it
async function enter() {
  if (busy || !win) return; busy = true;
  try {
    await win.loadFile(path.join(__dirname, 'loading.html')).catch(() => {}); if (win && !win.isVisible()) win.show();
    while (win) {
      try { const r = await net.fetch(SITE + '/', { cache: 'no-store', signal: AbortSignal.timeout(90000) }); if (r.ok && (await r.text()).includes(MARK)) { if (win) await win.loadURL(SITE + '/'); return; } } catch { /* no connection yet, or the page did not load: once more */ }
      await wait(2000);
    }
  } finally { busy = false; }
}

function open() {
  win = new BrowserWindow({ width: 1280, height: 720, minWidth: 960, minHeight: 540, show: false, fullscreen: true, backgroundColor: '#06080b', title: 'ikotti Strike', autoHideMenuBar: true, webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false } });
  const w = win.webContents;
  win.on('closed', () => { win = null; });
  w.on('will-prevent-unload', (e) => e.preventDefault()); // whoever closes the game means it: no silent refusal in the middle of a match
  w.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F11' && !k.isAutoRepeat) { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); } });
  w.on('did-fail-load', (e, code, text, url, main) => { if (main && code !== -3 && ours(url)) enter(); });
  w.on('render-process-gone', () => enter());
  w.on('will-navigate', (e) => { if (!ours(e.url)) e.preventDefault(); });
  w.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  enter();
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    Menu.setApplicationMenu(MAC ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }]) : null); // Mac: Cmd+Q, and copy and paste in the chat
    const may = new Set(['fullscreen', 'pointerLock', 'keyboardLock', 'clipboard-sanitized-write']); session.defaultSession.setPermissionRequestHandler((w, what, done) => done(may.has(what) && ours(w.getURL())));
    open();
  });
}
