const { app, BrowserWindow, ipcMain, shell, Tray, Menu } = require("electron");
const { spawn, execSync } = require("child_process");
const http = require("http");
const path = require("path");
const fs = require("fs");
const util = require("util");
const dotenv = require("dotenv");

// ── Paths ─────────────────────────────────────────────────────────────────────

const IS_PACKED = app.isPackaged;

const APP_DIR = IS_PACKED ? app.getAppPath() : path.resolve(__dirname, "..");
const RUNTIME_DIR = IS_PACKED ? process.resourcesPath : APP_DIR;

const ROOT_DIR = RUNTIME_DIR;

const BACKEND_DIR = path.join(ROOT_DIR, "backend");
const FRONTEND_DIR = path.join(ROOT_DIR, "frontend");

// ── Resolve node and docker paths ─────────────────────────────────────────────

function getNodePath() {
  try {
    return execSync("where node", { windowsHide: true })
      .toString()
      .split("\n")[0]
      .trim();
  } catch {
    const candidates = [
      "C:\\Program Files\\nodejs\\node.exe",
      path.join(process.env.ProgramFiles || "", "nodejs", "node.exe"),
      path.join(process.env.LOCALAPPDATA || "", "nvm", "current", "node.exe"),
      path.join(process.env.APPDATA || "", "nvm", "current", "node.exe"),
    ];
    return candidates.find(fs.existsSync) || "node";
  }
}

function getDockerPath() {
  try {
    return execSync("where docker", { windowsHide: true })
      .toString()
      .split("\n")[0]
      .trim();
  } catch {
    const candidates = [
      "C:\\Program Files\\Docker\\Docker\\resources\\bin\\docker.exe",
      path.join(
        process.env.ProgramFiles || "",
        "Docker",
        "Docker",
        "resources",
        "bin",
        "docker.exe",
      ),
    ];
    return candidates.find(fs.existsSync) || "docker";
  }
}

const NODE_EXE = getNodePath();
const DOCKER_EXE = getDockerPath();

// Keep recent logs so renderer can display a live debug console.
const LOG_BUFFER_LIMIT = 400;
const logBuffer = [];

const baseConsole = {
  log: console.log.bind(console),
  warn: console.warn.bind(console),
  error: console.error.bind(console),
};

function toLogText(value) {
  if (typeof value === "string") return value;
  if (value instanceof Error) return value.stack || value.message;
  return util.inspect(value, {
    depth: 4,
    breakLength: 120,
    compact: true,
    colors: false,
  });
}

function appendLog(level, args) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message: args.map(toLogText).join(" "),
  };

  logBuffer.push(entry);
  if (logBuffer.length > LOG_BUFFER_LIMIT) {
    logBuffer.shift();
  }

  const uiWindow = globalThis.__launcherWindow;
  if (uiWindow && !uiWindow.isDestroyed()) {
    uiWindow.webContents.send("launcher-log", entry);
  }
}

function patchConsole() {
  console.log = (...args) => {
    baseConsole.log(...args);
    appendLog("info", args);
  };

  console.warn = (...args) => {
    baseConsole.warn(...args);
    appendLog("warn", args);
  };

  console.error = (...args) => {
    baseConsole.error(...args);
    appendLog("error", args);
  };
}

patchConsole();

console.log("IS_PACKED:", IS_PACKED);
console.log("APP_DIR:", APP_DIR);
console.log("RUNTIME_DIR:", RUNTIME_DIR);
console.log("ROOT_DIR:", ROOT_DIR);
console.log("NODE_EXE:", NODE_EXE);
console.log("DOCKER_EXE:", DOCKER_EXE);

// ── State ─────────────────────────────────────────────────────────────────────

let win;
let tray = null;
let isQuitting = false;
let hasShownBackgroundHint = false;
let backendProc = null;
let frontendProc = null;

const BACKEND_PROBE_URL = "http://localhost:3000/api/health";
const FRONTEND_PROBE_URL = "http://localhost:4000";

const hasSingleInstanceLock = app.requestSingleInstanceLock();

if (!hasSingleInstanceLock) {
  app.quit();
}

app.on("second-instance", () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
});

// ── Env loader ────────────────────────────────────────────────────────────────

function loadBackendEnv() {
  const envPath = path.join(BACKEND_DIR, ".env");
  if (fs.existsSync(envPath)) {
    const parsed = dotenv.parse(fs.readFileSync(envPath));
    console.log("✓ backend/.env loaded from", envPath);
    return parsed;
  }
  console.warn("⚠ backend/.env not found at", envPath);
  return {};
}

// ── Spawn hidden process ──────────────────────────────────────────────────────

function spawnHidden(cmd, args, cwd, extraEnv = {}) {
  const child = spawn(cmd, args, {
    cwd,
    shell: false,
    windowsHide: true,
    detached: false,
    env: { ...process.env, ...extraEnv },
  });

  child.stdout?.on("data", (d) =>
    console.log(`[${path.basename(cmd)}]`, d.toString().trim()),
  );
  child.stderr?.on("data", (d) =>
    console.error(`[${path.basename(cmd)}]`, d.toString().trim()),
  );
  child.on("error", (e) =>
    console.error(`[${path.basename(cmd)}] error:`, e.message),
  );
  child.on("close", (code) =>
    console.log(`[${path.basename(cmd)}] exited with code`, code),
  );

  return child;
}

// ── Docker / runCmd ───────────────────────────────────────────────────────────

function runCmd(cmd, args, cwd = ROOT_DIR) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd,
      // Use direct process spawning so paths like "C:\Program Files\..." are not split by cmd.exe.
      shell: false,
      windowsHide: true,
      detached: false,
      env: { ...process.env, FORCE_COLOR: "0" },
    });

    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (d) => {
      stdout += d.toString();
    });
    child.stderr?.on("data", (d) => {
      stderr += d.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) return resolve({ stdout, stderr });
      reject(
        new Error(
          `${cmd} ${args.join(" ")} exited ${code}\n${stderr || stdout}`,
        ),
      );
    });
  });
}

function getComposePath() {
  const atRoot = path.join(ROOT_DIR, "docker-compose.yml");
  const atBackend = path.join(ROOT_DIR, "backend", "docker-compose.yml");
  if (fs.existsSync(atRoot)) return atRoot;
  if (fs.existsSync(atBackend)) return atBackend;
  throw new Error(
    "docker-compose.yml not found at:\n" + atRoot + "\n" + atBackend,
  );
}

async function ensureDockerRunning() {
  console.log("[docker] checking if Docker Desktop is running...");
  for (let i = 0; i < 10; i++) {
    try {
      await runCmd(DOCKER_EXE, ["info"]);
      console.log("[docker] Docker is running ✓");
      return true;
    } catch {
      console.log(`[docker] waiting for Docker Desktop... (${i + 1}/10)`);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  throw new Error(
    "Docker Desktop is not running.\nPlease start Docker Desktop and try again.",
  );
}

async function startInfra() {
  const cp = getComposePath();
  await runCmd(DOCKER_EXE, ["compose", "-f", cp, "up", "-d"]);
}

async function stopInfra() {
  const cp = getComposePath();
  await runCmd(DOCKER_EXE, ["compose", "-f", cp, "stop"]);
}

async function getInfraStatus() {
  try {
    const cp = getComposePath();
    const { stdout } = await runCmd(DOCKER_EXE, [
      "compose",
      "-f",
      cp,
      "ps",
      "--format",
      "json",
    ]);

    if (!stdout.trim()) return "stopped";

    const lines = stdout.trim().split("\n").filter(Boolean);
    const containers = lines
      .map((l) => {
        try {
          return JSON.parse(l);
        } catch {
          return null;
        }
      })
      .filter(Boolean);

    if (containers.length === 0) return "stopped";

    const allRunning = containers.every(
      (c) => c.State === "running" || c.Status?.toLowerCase().includes("up"),
    );
    const anyRunning = containers.some(
      (c) => c.State === "running" || c.Status?.toLowerCase().includes("up"),
    );

    if (allRunning) return "online";
    if (anyRunning) return "partial";
    return "stopped";
  } catch (e) {
    console.error("[infra] getInfraStatus error:", e.message);
    return "unknown";
  }
}

// ── Health checks ─────────────────────────────────────────────────────────────

function checkHttp(url, timeoutMs = 3000, isHealthyStatus) {
  const healthPredicate =
    isHealthyStatus || ((statusCode) => statusCode >= 200 && statusCode < 400);

  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      resolve(healthPredicate(res.statusCode));
    });
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      resolve(false);
    });
    req.on("error", () => resolve(false));
  });
}

function isProcessAlive(proc) {
  return Boolean(proc && !proc.killed && proc.exitCode === null);
}

async function waitForService(
  url,
  retries = 15,
  delayMs = 2000,
  isHealthyStatus,
) {
  for (let i = 0; i < retries; i++) {
    const ok = await checkHttp(url, 3000, isHealthyStatus);
    if (ok) return true;
    console.log(`[health] waiting for ${url} (attempt ${i + 1}/${retries})`);
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return false;
}

async function getHealthStatus() {
  const [backendOk, frontendOk] = await Promise.all([
    checkHttp(BACKEND_PROBE_URL).catch(() => false),
    checkHttp(FRONTEND_PROBE_URL).catch(() => false),
  ]);

  return {
    backend: backendOk
      ? "online"
      : isProcessAlive(backendProc)
        ? "starting"
        : "stopped",
    frontend: frontendOk
      ? "online"
      : isProcessAlive(frontendProc)
        ? "starting"
        : "stopped",
  };
}

// ── Build check ───────────────────────────────────────────────────────────────

function ensureBuildArtifacts() {
  const backendEntry = path.join(BACKEND_DIR, "dist", "main.js");
  const frontendEntry = path.join(FRONTEND_DIR, "build", "server", "index.js");
  const missing = [];

  if (!fs.existsSync(backendEntry)) missing.push(backendEntry);
  if (!fs.existsSync(frontendEntry)) missing.push(frontendEntry);

  if (missing.length > 0) {
    throw new Error(`Missing build files:\n${missing.join("\n")}`);
  }
}

// ── Services ──────────────────────────────────────────────────────────────────

function startAllServices() {
  const backendEnv = loadBackendEnv();

  backendProc = spawnHidden(
    NODE_EXE,
    [path.join(BACKEND_DIR, "dist", "main.js")],
    BACKEND_DIR,
    backendEnv,
  );

  frontendProc = spawnHidden(
    NODE_EXE,
    [
      path.join(
        FRONTEND_DIR,
        "node_modules",
        "@react-router",
        "serve",
        "dist",
        "cli.js",
      ),
      "./build/server/index.js",
    ],
    FRONTEND_DIR,
    { NODE_ENV: "production", PORT: "4000" },
  );
}

function stopAllServices() {
  if (backendProc && !backendProc.killed) {
    backendProc.kill("SIGTERM");
    backendProc = null;
  }
  if (frontendProc && !frontendProc.killed) {
    frontendProc.kill("SIGTERM");
    frontendProc = null;
  }
}

async function getStatus() {
  const [infraStatus, health] = await Promise.all([
    getInfraStatus(),
    getHealthStatus(),
  ]);

  return {
    infra: infraStatus,
    backend: health.backend,
    frontend: health.frontend,
  };
}

async function startServices() {
  ensureBuildArtifacts();

  await ensureDockerRunning();

  try {
    await startInfra();
  } catch (e) {
    console.error("Docker warning:", e.message);
  }

  stopAllServices();
  startAllServices();

  console.log("[health] waiting for backend on :3000...");
  const backendReady = await waitForService(BACKEND_PROBE_URL, 15, 2000);
  console.log("[health] backend ready:", backendReady);

  console.log("[health] waiting for frontend on :4000...");
  const frontendReady = await waitForService(FRONTEND_PROBE_URL);
  console.log("[health] frontend ready:", frontendReady);

  if (!backendReady) console.warn("⚠ Backend did not respond after retries");
  if (!frontendReady) console.warn("⚠ Frontend did not respond after retries");
}

async function stopServices() {
  stopAllServices();
  try {
    await stopInfra();
  } catch (e) {
    console.error("Docker stop warning:", e.message);
  }
}

// ── Window ────────────────────────────────────────────────────────────────────

function createWindow() {
  win = new BrowserWindow({
    width: 420,
    height: 370,
    resizable: false,
    icon: path.join(__dirname, "icon.png"),
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, "index.html"));
  globalThis.__launcherWindow = win;

  if (!IS_PACKED) {
    win.webContents.openDevTools({ mode: "detach" });
  }

  win.on("close", (event) => {
    if (isQuitting) return;
    event.preventDefault();
    win.hide();

    if (!hasShownBackgroundHint) {
      hasShownBackgroundHint = true;
      win.webContents.send(
        "background-info",
        "Launcher is still running in background. Use the tray icon to reopen.",
      );
    }
  });

  win.on("closed", () => {
    if (globalThis.__launcherWindow === win) {
      globalThis.__launcherWindow = null;
    }
  });
}

// ── Tray ──────────────────────────────────────────────────────────────────────

function createTray() {
  tray = new Tray(path.join(__dirname, "icon.png"));
  tray.setToolTip("Negoce Launcher");

  tray.setContextMenu(
    Menu.buildFromTemplate([
      {
        label: "Open Launcher",
        click: () => {
          win?.show();
          win?.focus();
        },
      },
      {
        label: "Open App",
        click: () => shell.openExternal("http://localhost:4000"),
      },
      { type: "separator" },
      {
        label: "Start Services",
        click: async () => {
          try {
            await startServices();
          } catch (e) {
            console.error("Start failed:", e.message);
          }
        },
      },
      {
        label: "Stop Services",
        click: async () => {
          try {
            await stopServices();
          } catch (e) {
            console.error("Stop failed:", e.message);
          }
        },
      },
      { type: "separator" },
      {
        label: "Quit Launcher",
        click: () => {
          app.quit();
        },
      },
    ]),
  );

  tray.on("double-click", () => {
    win?.show();
    win?.focus();
  });
}

// ── App Lifecycle ─────────────────────────────────────────────────────────────

app.whenReady().then(async () => {
  if (process.platform === "win32") {
    app.setAppUserModelId("com.negoce.launcher");
  }

  createWindow();
  createTray();

  win.webContents.once("did-finish-load", () => {
    win.webContents.send("auto-starting");
  });

  try {
    await startServices();
    win.webContents.send("auto-started");
  } catch (e) {
    win.webContents.send("auto-error", e.message);
  }
});

app.on("before-quit", async (event) => {
  if (isQuitting) return;
  event.preventDefault();
  isQuitting = true;
  win?.webContents.send("stopping");
  await stopServices();
  app.exit(0);
});

app.on("window-all-closed", () => {
  // Keep alive in tray
});

app.on("activate", () => {
  win?.show();
  win?.focus();
});

// ── IPC ───────────────────────────────────────────────────────────────────────

ipcMain.handle("start-all", async () => {
  const warnings = [];
  try {
    await startServices();
  } catch (e) {
    warnings.push(e.message);
  }
  return { ok: true, warnings };
});

ipcMain.handle("stop-all", async () => {
  const warnings = [];
  try {
    await stopServices();
  } catch (e) {
    warnings.push(e.message);
  }
  return { ok: true, warnings };
});

ipcMain.handle("quit-and-stop", async () => {
  await stopServices();
  isQuitting = true;
  app.quit();
  return { ok: true };
});

ipcMain.handle("status", async () => getStatus());

ipcMain.handle("get-logs", async () => ({ ok: true, logs: logBuffer }));

ipcMain.handle("clear-logs", async () => {
  logBuffer.length = 0;
  return { ok: true };
});

ipcMain.handle("open-app", () => {
  shell.openExternal("http://localhost:4000");
  return { ok: true };
});
