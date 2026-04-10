const http = require("http");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const port = 4173;
const dataPath = path.join(root, "momentum-data.json");

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

function createSeedData() {
  return {
    profile: {
      id: 1,
      name: "Riya",
      syncScore: 88,
    },
    stats: {
      steps: 8420,
      stepGoal: 10000,
      water: 6.2,
      waterGoal: 8,
      sleep: 7.5,
      sleepGoal: 8,
      calories: 1980,
      calorieGoal: 2200,
    },
    tasks: [
      { id: 1, title: "Ship the dashboard refresh", category: "Deep Work", done: 1 },
      { id: 2, title: "Record product walkthrough", category: "Admin", done: 0 },
      { id: 3, title: "Plan tomorrow's focus scene", category: "Learning", done: 0 },
    ],
    timeline: [
      { id: 1, timeLabel: "07:00 AM", title: "Morning map", detail: "Planned the three most important tasks before opening chat and email." },
      { id: 2, timeLabel: "10:30 AM", title: "Design sprint", detail: "Finished a focused layout pass with distraction-free timer blocks." },
      { id: 3, timeLabel: "04:45 PM", title: "Review reset", detail: "Closed the day with journaling and tomorrow's first task already chosen." },
    ],
    workouts: [
      { id: 1, bodyPart: "Upper Body", title: "Desk reset flow", detail: "Neck release, shoulder circles, and light push work for 12 minutes." },
      { id: 2, bodyPart: "Lower Body", title: "Walk and stretch", detail: "Short brisk walk with calf, hamstring, and hip mobility sequence." },
      { id: 3, bodyPart: "Recovery", title: "Evening unwind", detail: "Breathing, spinal twist, and hydration check before sleep." },
    ],
    focusSessions: [
      { id: 1, dayLabel: "Monday", title: "Prototype sprint", minutes: 50, tag: "Design" },
      { id: 2, dayLabel: "Tuesday", title: "Reading block", minutes: 35, tag: "Study" },
      { id: 3, dayLabel: "Wednesday", title: "Client revisions", minutes: 45, tag: "Deep Work" },
    ],
    habits: [
      { id: 1, name: "Morning planning", streak: 7, completedToday: 1, accent: "#7df9ff" },
      { id: 2, name: "Inbox zero sprint", streak: 4, completedToday: 0, accent: "#ffb86b" },
      { id: 3, name: "Deep work block", streak: 12, completedToday: 1, accent: "#9d7bff" },
      { id: 4, name: "Stretch and walk", streak: 9, completedToday: 0, accent: "#6dff9b" },
    ],
    journalEntries: [
      { id: 1, entryDate: "2026-04-08", mood: "Focused", highlight: "Finished the dashboard redesign and stayed under distraction budget." },
      { id: 2, entryDate: "2026-04-09", mood: "Balanced", highlight: "Protected a 45-minute focus block and cleared three admin tasks." },
    ],
    focusScenes: [
      { id: 1, title: "Neon Rain Room", durationLabel: "25 min scene", description: "Animated city lights and rain ambience for quick focus sprints.", videoUrl: "https://www.youtube.com/embed/jfKfPfyJRdk?si=focus1" },
      { id: 2, title: "Ocean Depth Flow", durationLabel: "45 min scene", description: "Slow underwater motion for calm reading, planning, and writing.", videoUrl: "https://www.youtube.com/embed/rUxyKA_-grg?si=focus2" },
      { id: 3, title: "Sunrise Desk Loop", durationLabel: "60 min scene", description: "Warm daylight visuals to keep long-form work steady and bright.", videoUrl: "https://www.youtube.com/embed/5qap5aO4i9A?si=focus3" },
    ],
  };
}

function readStore() {
  if (!fs.existsSync(dataPath)) {
    const seed = createSeedData();
    fs.writeFileSync(dataPath, JSON.stringify(seed, null, 2));
    return seed;
  }
  return JSON.parse(fs.readFileSync(dataPath, "utf8"));
}

function writeStore(store) {
  fs.writeFileSync(dataPath, JSON.stringify(store, null, 2));
}

function nextId(items) {
  return items.length ? Math.max(...items.map((item) => item.id)) + 1 : 1;
}

function buildDatabaseView(store) {
  return {
    file: dataPath,
    tableCounts: {
      health_stats: 1,
      tasks: store.tasks.length,
      timeline: store.timeline.length,
      focus_sessions: store.focusSessions.length,
      habits: store.habits.length,
      journal_entries: store.journalEntries.length,
    },
    preview: [
      {
        tableName: "stats",
        summary: `steps=${store.stats.steps}, sleep=${store.stats.sleep}, water=${store.stats.water}`,
      },
      {
        tableName: "tasks",
        summary: store.tasks.length ? store.tasks[store.tasks.length - 1].title : "No tasks",
      },
      {
        tableName: "journal_entries",
        summary: store.journalEntries.length
          ? `${store.journalEntries[store.journalEntries.length - 1].mood}: ${store.journalEntries[store.journalEntries.length - 1].highlight}`
          : "No journal entries",
      },
    ],
  };
}

function getState() {
  const store = readStore();
  return {
    profile: store.profile,
    stats: store.stats,
    tasks: store.tasks,
    timeline: store.timeline,
    workouts: store.workouts,
    focusSessions: store.focusSessions,
    habits: store.habits,
    journalEntries: store.journalEntries.slice().reverse(),
    focusScenes: store.focusScenes,
    database: buildDatabaseView(store),
  };
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

async function handleApi(req, res) {
  if (req.url === "/api/state" && req.method === "GET") {
    sendJson(res, 200, getState());
    return true;
  }

  if (req.url === "/api/tasks" && req.method === "POST") {
    const body = await parseBody(req);
    const title = String(body.title || "").trim();
    const category = String(body.category || "Task").trim() || "Task";
    if (!title) {
      sendJson(res, 400, { error: "Title is required." });
      return true;
    }
    const store = readStore();
    store.tasks.push({ id: nextId(store.tasks), title, category, done: 0 });
    writeStore(store);
    sendJson(res, 200, getState());
    return true;
  }

  if (req.url.startsWith("/api/tasks/") && req.method === "POST") {
    const id = Number(req.url.split("/").pop());
    const body = await parseBody(req);
    const store = readStore();
    if (body.action === "toggle") {
      store.tasks = store.tasks.map((task) => (task.id === id ? { ...task, done: task.done ? 0 : 1 } : task));
    } else if (body.action === "delete") {
      store.tasks = store.tasks.filter((task) => task.id !== id);
    }
    writeStore(store);
    sendJson(res, 200, getState());
    return true;
  }

  if (req.url === "/api/stats" && req.method === "POST") {
    const body = await parseBody(req);
    const store = readStore();
    store.stats = {
      steps: Number(body.steps) || 0,
      stepGoal: Number(body.stepGoal) || 10000,
      water: Number(body.water) || 0,
      waterGoal: Number(body.waterGoal) || 8,
      sleep: Number(body.sleep) || 0,
      sleepGoal: Number(body.sleepGoal) || 8,
      calories: Number(body.calories) || 0,
      calorieGoal: Number(body.calorieGoal) || 2200,
    };
    writeStore(store);
    sendJson(res, 200, getState());
    return true;
  }

  if (req.url === "/api/focus-sessions" && req.method === "POST") {
    const body = await parseBody(req);
    const title = String(body.title || "").trim();
    const minutes = Number(body.minutes) || 0;
    if (!title || minutes <= 0) {
      sendJson(res, 400, { error: "Title and minutes are required." });
      return true;
    }
    const store = readStore();
    store.focusSessions.unshift({
      id: nextId(store.focusSessions),
      dayLabel: String(body.dayLabel || "Today").trim() || "Today",
      title,
      minutes,
      tag: String(body.tag || "Focus").trim() || "Focus",
    });
    writeStore(store);
    sendJson(res, 200, getState());
    return true;
  }

  if (req.url.startsWith("/api/habits/") && req.method === "POST") {
    const id = Number(req.url.split("/").pop());
    const store = readStore();
    store.habits = store.habits.map((habit) => {
      if (habit.id !== id) {
        return habit;
      }
      const completedToday = habit.completedToday ? 0 : 1;
      const streak = completedToday ? habit.streak + 1 : Math.max(0, habit.streak - 1);
      return { ...habit, completedToday, streak };
    });
    writeStore(store);
    sendJson(res, 200, getState());
    return true;
  }

  if (req.url === "/api/journal" && req.method === "POST") {
    const body = await parseBody(req);
    const mood = String(body.mood || "").trim();
    const highlight = String(body.highlight || "").trim();
    if (!mood || !highlight) {
      sendJson(res, 400, { error: "Mood and highlight are required." });
      return true;
    }
    const store = readStore();
    store.journalEntries.push({
      id: nextId(store.journalEntries),
      entryDate: String(body.entryDate || new Date().toISOString().slice(0, 10)).trim(),
      mood,
      highlight,
    });
    writeStore(store);
    sendJson(res, 200, getState());
    return true;
  }

  return false;
}

readStore();

const server = http.createServer(async (req, res) => {
  try {
    if (req.url.startsWith("/api/")) {
      const handled = await handleApi(req, res);
      if (!handled) {
        sendJson(res, 404, { error: "Not found" });
      }
      return;
    }

    const requestPath = req.url === "/" ? "/index.html" : req.url.split("?")[0];
    const safePath = path.normalize(requestPath).replace(/^(\.\.[\\/])+/, "");
    const filePath = path.join(root, safePath);

    fs.readFile(filePath, (error, data) => {
      if (error) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not found");
        return;
      }

      const extension = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        "Content-Type": mimeTypes[extension] || "text/plain; charset=utf-8",
      });
      res.end(data);
    });
  } catch (error) {
    sendJson(res, 500, { error: error.message });
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Momentum Studio running at http://127.0.0.1:${port}`);
});
