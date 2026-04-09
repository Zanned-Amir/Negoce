// bridge.js — DevLauncher bridge server
// Run: node bridge.js
// Requires: npm install --prefix . express cors

const express = require("express");
const cors = require("cors");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const { EventEmitter } = require("events");

const app = express();
const events = new EventEmitter();
events.setMaxListeners(50);

app.use(cors());
app.use(express.json());

// ── CONFIG ────────────────────────────────────────────────────────────────────
const BACKEND_DIR = path.resolve(__dirname, "backend");
const FRONTEND_DIR = path.resolve(__dirname, "frontend");
const DOCKER_CMD = "docker-compose";
const NPM_CMD = "npm";

const SERVICES = {
  infra: {
    name: "Infrastructure",
    desc: "PostgreSQL · Redis · MinIO",
    icon: "database",
    cmd: DOCKER_CMD,
    args: ["up", "-d"],
    cwd: BACKEND_DIR,
    port: null,
    stopCmd: DOCKER_CMD,
    stopArgs: ["stop"],
    ready: /done|started|running|healthy|network.*created|container.*started/i,
  },
  backend: {
    name: "Backend",
    desc: "NestJS · :3000",
    icon: "server",
    shellCmd: "npm run build && npm run start:prod",
    cwd: BACKEND_DIR,
    port: 3000,
    stopCmd: null,
    ready: /Nest application successfully started|listening on/i,
  },
  frontend: {
    name: "Frontend",
    desc: "React Router Serve · :5173",
    icon: "monitor",
    shellCmd: "npm run build && npm run start",
    cwd: FRONTEND_DIR,
    port: 5173,
    stopCmd: null,
    ready: /localhost|listening|ready in/i,
  },
};

// ── STATE ─────────────────────────────────────────────────────────────────────
const procs = {};
const status = {};
Object.keys(SERVICES).forEach((id) => {
  status[id] = { state: "stopped", logs: [] };
});

function addLog(id, text, type = "") {
  const entry = { text, type, ts: Date.now() };
  status[id].logs.push(entry);
  if (status[id].logs.length > 300) status[id].logs.shift();
  events.emit("log", { id, ...entry });
}

// ── START ─────────────────────────────────────────────────────────────────────
function startService(id) {
  if (procs[id]) return { error: "already running" };
  const cfg = SERVICES[id];

  status[id].state = "starting";
  status[id].logs = [];
  addLog(id, `▶ Starting ${cfg.name}...`, "info");
  events.emit("status", { id, state: "starting" });

  const child = cfg.shellCmd
    ? spawn(cfg.shellCmd, {
        cwd: cfg.cwd,
        shell: true,
        env: { ...process.env, FORCE_COLOR: "0" },
      })
    : spawn(cfg.cmd, cfg.args, {
        cwd: cfg.cwd,
        shell: process.platform === "win32",
        env: { ...process.env, FORCE_COLOR: "0" },
      });

  procs[id] = child;

  const onData = (data) => {
    const lines = data
      .toString()
      .replace(/\x1B\[[0-9;]*m/g, "")
      .split("\n");
    lines.forEach((line) => {
      if (!line.trim()) return;
      const isErr =
        /error|failed|exception/i.test(line) &&
        !/NestFactory|already/i.test(line);
      addLog(id, line, isErr ? "err" : "");
      if (cfg.ready.test(line) && status[id].state === "starting") {
        status[id].state = "running";
        const portStr = cfg.port ? ` on port ${cfg.port}` : "";
        addLog(id, `✓ ${cfg.name} is ready${portStr}`, "ok");
        events.emit("status", { id, state: "running" });
      }
    });
  };

  child.stdout.on("data", onData);
  child.stderr.on("data", onData);

  child.on("close", (code) => {
    delete procs[id];

    // docker-compose up -d exits after containers start
    if (id === "infra" && (code === 0 || code === null)) {
      if (status[id].state !== "running") {
        status[id].state = "running";
        events.emit("status", { id, state: "running" });
      }
      addLog(
        id,
        `docker-compose exited (code ${code}) — containers are running in background`,
        "info",
      );
      return;
    }

    const newState = code === 0 || code === null ? "stopped" : "error";
    status[id].state = newState;
    addLog(
      id,
      `Process exited (code ${code})`,
      code && code !== 0 ? "err" : "",
    );
    events.emit("status", { id, state: newState });
  });

  return { ok: true };
}

// ── STOP ──────────────────────────────────────────────────────────────────────
function stopService(id) {
  const cfg = SERVICES[id];
  const child = procs[id];

  if (id === "infra") {
    addLog(id, "■ Stopping infrastructure...", "info");
    const down = spawn(cfg.stopCmd, cfg.stopArgs, {
      cwd: cfg.cwd,
      shell: false,
    });
    down.stdout.on("data", (d) => addLog(id, d.toString().trim(), ""));
    down.stderr.on("data", (d) => addLog(id, d.toString().trim(), ""));
    down.on("close", () => {
      status[id].state = "stopped";
      addLog(id, "■ Infrastructure stopped.", "err");
      events.emit("status", { id, state: "stopped" });
    });
    if (child) delete procs[id];
    return { ok: true };
  }

  if (!child) return { error: "not running" };
  try {
    if (process.platform === "win32") {
      spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        shell: true,
      });
    } else {
      process.kill(-child.pid, "SIGTERM");
    }
  } catch (e) {}
  delete procs[id];
  status[id].state = "stopped";
  addLog(id, `■ ${cfg.name} stopped.`, "err");
  events.emit("status", { id, state: "stopped" });
  return { ok: true };
}

// ── CANCEL ────────────────────────────────────────────────────────────────────
app.post("/cancel/:id", (req, res) => {
  const { id } = req.params;
  if (!SERVICES[id]) return res.status(404).json({ error: "unknown service" });

  const child = procs[id];

  if (!child) {
    // No process — just reset state (handles error state reset too)
    status[id].state = "stopped";
    addLog(id, `✕ ${SERVICES[id].name} cancelled / reset.`, "err");
    events.emit("status", { id, state: "stopped" });
    return res.json({ ok: true });
  }

  // Kill running/starting process
  try {
    if (process.platform === "win32") {
      spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        shell: true,
      });
    } else {
      process.kill(-child.pid, "SIGTERM");
    }
  } catch (e) {}

  delete procs[id];
  status[id].state = "stopped";
  addLog(id, `✕ ${SERVICES[id].name} cancelled and stopped.`, "err");
  events.emit("status", { id, state: "stopped" });
  return res.json({ ok: true });
});

// ── REST API ──────────────────────────────────────────────────────────────────
app.get("/status", (req, res) => {
  const out = {};
  Object.keys(SERVICES).forEach((id) => {
    out[id] = {
      ...status[id],
      port: SERVICES[id].port,
      name: SERVICES[id].name,
    };
  });
  res.json(out);
});

app.post("/start/:id", (req, res) => {
  const { id } = req.params;
  if (!SERVICES[id]) return res.status(404).json({ error: "unknown service" });
  res.json(startService(id));
});

app.post("/stop/:id", (req, res) => {
  const { id } = req.params;
  if (!SERVICES[id]) return res.status(404).json({ error: "unknown service" });
  res.json(stopService(id));
});

app.post("/start-all", (req, res) => {
  if (
    status["infra"].state === "stopped" ||
    status["infra"].state === "error"
  ) {
    startService("infra");
    setTimeout(() => startService("backend"), 5000);
    setTimeout(() => startService("frontend"), 5500);
  } else {
    if (status["backend"].state === "stopped") startService("backend");
    if (status["frontend"].state === "stopped")
      setTimeout(() => startService("frontend"), 500);
  }
  res.json({ ok: true });
});

app.post("/stop-all", (req, res) => {
  ["frontend", "backend", "infra"].forEach((id, i) => {
    setTimeout(() => stopService(id), i * 800);
  });
  res.json({ ok: true });
});

// ── SERVER-SENT EVENTS ────────────────────────────────────────────────────────
app.get("/events", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const send = (event, data) =>
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  Object.keys(SERVICES).forEach((id) => {
    send("status", { id, state: status[id].state });
    status[id].logs.forEach((l) => send("log", { id, ...l }));
  });

  const onLog = (d) => send("log", d);
  const onStatus = (d) => send("status", d);
  events.on("log", onLog);
  events.on("status", onStatus);
  req.on("close", () => {
    events.off("log", onLog);
    events.off("status", onStatus);
  });
});

// ── SERVE LAUNCHER HTML ───────────────────────────────────────────────────────
app.get("/", (req, res) => {
  const file = path.join(__dirname, "dev-launcher.html");
  const html = fs.existsSync(file)
    ? fs.readFileSync(file, "utf8")
    : "<h1>dev-launcher.html not found in project root</h1>";
  res.setHeader("Content-Type", "text/html");
  res.send(html);
});

// ── BOOT ──────────────────────────────────────────────────────────────────────
const PORT = 9999;
app.listen(PORT, "127.0.0.1", () => {
  console.log("");
  console.log("  🚀  DevLauncher bridge running");
  console.log(`  →   http://localhost:${PORT}`);
  console.log("");
  const open =
    process.platform === "win32"
      ? "start"
      : process.platform === "darwin"
        ? "open"
        : "xdg-open";
  spawn(open, [`http://localhost:${PORT}`], {
    shell: true,
    detached: true,
    stdio: "ignore",
  });
});

process.on("SIGINT", () => {
  Object.keys(procs).forEach((id) => stopService(id));
  process.exit();
});
process.on("SIGTERM", () => {
  Object.keys(procs).forEach((id) => stopService(id));
  process.exit();
});
