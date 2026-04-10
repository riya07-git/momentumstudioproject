const STORAGE_KEYS = {
  users: "flowforge-users",
  session: "flowforge-session",
};

const defaultRoutines = [
  { title: "Morning planning", time: "07:30", category: "Personal" },
  { title: "Workout", time: "18:00", category: "Health" },
  { title: "Deep work session", time: "10:00", category: "Work" },
];

const app = document.querySelector("#app");

function loadUsers() {
  return JSON.parse(localStorage.getItem(STORAGE_KEYS.users) || "[]");
}

function saveUsers(users) {
  localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
}

function getSessionUserId() {
  return localStorage.getItem(STORAGE_KEYS.session);
}

function setSessionUserId(userId) {
  localStorage.setItem(STORAGE_KEYS.session, userId);
}

function clearSession() {
  localStorage.removeItem(STORAGE_KEYS.session);
}

function createId() {
  if (window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }

  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function formatDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function todayKey() {
  return formatDateKey(new Date());
}

function formatLongDate(dateString) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(dateString));
}

function toLabelDate(dateString) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(dateString));
}

function getCurrentUser() {
  const users = loadUsers();
  const sessionId = getSessionUserId();
  return users.find((user) => user.id === sessionId) || null;
}

function updateCurrentUser(nextUser) {
  const users = loadUsers();
  const nextUsers = users.map((user) => (user.id === nextUser.id ? nextUser : user));
  saveUsers(nextUsers);
}

function createUser({ name, email, password }) {
  return {
    id: createId(),
    name,
    email: email.toLowerCase(),
    password,
    routines: defaultRoutines.map((routine) => ({
      id: createId(),
      ...routine,
      history: {},
      createdAt: new Date().toISOString(),
    })),
  };
}

function computeStreak(history) {
  let streak = 0;
  const current = new Date(todayKey());

  while (true) {
    const key = formatDateKey(current);
    if (!history[key]) {
      break;
    }
    streak += 1;
    current.setDate(current.getDate() - 1);
  }

  return streak;
}

function getDailyCompletionCount(user, dateString) {
  return user.routines.reduce((count, routine) => count + (routine.history[dateString] ? 1 : 0), 0);
}

function getHeatmapDates(days = 140) {
  const dates = [];
  const current = new Date();
  current.setHours(0, 0, 0, 0);

  for (let index = days - 1; index >= 0; index -= 1) {
    const next = new Date(current);
    next.setDate(current.getDate() - index);
    dates.push(formatDateKey(next));
  }

  return dates;
}

function completionLevel(count) {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count === 2) return 2;
  if (count === 3) return 3;
  return 4;
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderAuth() {
  app.innerHTML = document.querySelector("#auth-template").innerHTML;

  const loginForm = document.querySelector("#login-form");
  const signupForm = document.querySelector("#signup-form");
  const message = document.querySelector("#auth-message");
  const tabs = document.querySelectorAll("[data-auth-view]");

  function setAuthView(view) {
    tabs.forEach((tab) => tab.classList.toggle("is-active", tab.dataset.authView === view));
    loginForm.classList.toggle("is-hidden", view !== "login");
    signupForm.classList.toggle("is-hidden", view !== "signup");
    message.textContent = "";
    message.className = "status-message";
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => setAuthView(tab.dataset.authView));
  });

  loginForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(loginForm);
    const email = String(formData.get("email")).trim().toLowerCase();
    const password = String(formData.get("password")).trim();
    const users = loadUsers();
    const user = users.find((entry) => entry.email === email && entry.password === password);

    if (!user) {
      message.textContent = "We could not find a matching account. Check your email or password.";
      message.className = "status-message is-error";
      return;
    }

    setSessionUserId(user.id);
    renderApp();
  });

  signupForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(signupForm);
    const name = String(formData.get("name")).trim();
    const email = String(formData.get("email")).trim().toLowerCase();
    const password = String(formData.get("password")).trim();
    const users = loadUsers();

    if (users.some((user) => user.email === email)) {
      message.textContent = "That email is already registered. Sign in instead or use a different email.";
      message.className = "status-message is-error";
      return;
    }

    const user = createUser({ name, email, password });
    saveUsers([...users, user]);
    setSessionUserId(user.id);
    renderApp();
  });
}

function renderDashboard(user) {
  app.innerHTML = document.querySelector("#dashboard-template").innerHTML;

  const currentDay = todayKey();
  const completedToday = getDailyCompletionCount(user, currentDay);
  const completionRate = user.routines.length
    ? Math.round((completedToday / user.routines.length) * 100)
    : 0;
  const streaks = user.routines.map((routine) => computeStreak(routine.history));
  const bestStreak = streaks.length ? Math.max(...streaks) : 0;

  document.querySelector("#welcome-title").textContent = `Welcome, ${user.name}`;
  document.querySelector("#today-label").textContent = formatLongDate(currentDay);
  document.querySelector("#completion-chip").textContent = `${completionRate}% complete today`;
  document.querySelector("#today-completed").textContent = String(completedToday);
  document.querySelector("#active-streak").textContent = String(bestStreak);
  document.querySelector("#total-routines").textContent = String(user.routines.length);

  renderRoutineList(user);
  renderHeatmap(user);
  renderInsights(user);

  document.querySelector("#logout-button").addEventListener("click", () => {
    clearSession();
    renderApp();
  });

  const routineForm = document.querySelector("#routine-form");
  routineForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(routineForm);
    const title = String(formData.get("title")).trim();
    const time = String(formData.get("time")).trim();
    const category = String(formData.get("category")).trim();

    if (!title || !time) {
      return;
    }

    const nextUser = {
      ...user,
      routines: [
        {
          id: createId(),
          title,
          time,
          category,
          history: {},
          createdAt: new Date().toISOString(),
        },
        ...user.routines,
      ],
    };

    updateCurrentUser(nextUser);
    renderApp();
  });
}

function renderRoutineList(user) {
  const currentDay = todayKey();
  const list = document.querySelector("#routine-list");

  if (!user.routines.length) {
    list.innerHTML = `<div class="empty-state">No routines yet. Add your first task to start tracking your day.</div>`;
    return;
  }

  const routinesMarkup = [...user.routines]
    .sort((left, right) => left.time.localeCompare(right.time))
    .map((routine) => {
      const streak = computeStreak(routine.history);
      const isComplete = Boolean(routine.history[currentDay]);

      return `
        <article class="routine-item">
          <input class="routine-toggle" type="checkbox" data-action="toggle" data-id="${routine.id}" ${
            isComplete ? "checked" : ""
          } aria-label="Toggle ${escapeHtml(routine.title)}" />
          <div class="routine-copy">
            <h3>${escapeHtml(routine.title)}</h3>
            <div class="routine-meta">
              <span class="tag">${escapeHtml(routine.category)}</span>
              <span class="tag">${escapeHtml(routine.time)}</span>
            </div>
          </div>
          <div class="routine-stats">
            <span class="metric">${streak} day streak</span>
            <button class="delete-button" data-action="delete" data-id="${routine.id}">Remove</button>
          </div>
        </article>
      `;
    })
    .join("");

  list.innerHTML = routinesMarkup;

  list.querySelectorAll("[data-action='toggle']").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      const routineId = checkbox.dataset.id;
      const nextUser = {
        ...user,
        routines: user.routines.map((routine) => {
          if (routine.id !== routineId) {
            return routine;
          }

          const nextHistory = { ...routine.history };
          if (checkbox.checked) {
            nextHistory[currentDay] = true;
          } else {
            delete nextHistory[currentDay];
          }

          return { ...routine, history: nextHistory };
        }),
      };

      updateCurrentUser(nextUser);
      renderApp();
    });
  });

  list.querySelectorAll("[data-action='delete']").forEach((button) => {
    button.addEventListener("click", () => {
      const routineId = button.dataset.id;
      const nextUser = {
        ...user,
        routines: user.routines.filter((routine) => routine.id !== routineId),
      };

      updateCurrentUser(nextUser);
      renderApp();
    });
  });
}

function renderHeatmap(user) {
  const legend = document.querySelector("#heatmap-legend");
  const heatmap = document.querySelector("#heatmap");
  const days = getHeatmapDates();
  const columns = [];

  for (let index = 0; index < days.length; index += 7) {
    columns.push(days.slice(index, index + 7));
  }

  legend.innerHTML = `
    <span>Less</span>
    <div class="legend-scale">
      <span style="background: var(--empty-cell)"></span>
      <span style="background: var(--cell-1)"></span>
      <span style="background: var(--cell-2)"></span>
      <span style="background: var(--cell-3)"></span>
      <span style="background: var(--cell-4)"></span>
    </div>
    <span>More</span>
  `;

  heatmap.innerHTML = columns
    .map((week) => {
      const cells = week
        .map((dateString) => {
          const count = getDailyCompletionCount(user, dateString);
          const level = completionLevel(count);
          const tooltip = `${count} completed task${count === 1 ? "" : "s"} on ${toLabelDate(dateString)}`;

          return `<div class="heatmap-cell" data-level="${level}" data-tooltip="${tooltip}"></div>`;
        })
        .join("");

      return `<div class="heatmap-column">${cells}</div>`;
    })
    .join("");
}

function renderInsights(user) {
  const container = document.querySelector("#insight-list");
  const currentDay = todayKey();
  const completedToday = getDailyCompletionCount(user, currentDay);
  const totals = getHeatmapDates(30).map((dateString) => getDailyCompletionCount(user, dateString));
  const monthlyCompleted = totals.reduce((sum, count) => sum + count, 0);
  const bestRoutine = [...user.routines].sort(
    (left, right) => computeStreak(right.history) - computeStreak(left.history)
  )[0];

  const insights = [
    {
      title: "Today's pace",
      body: `${completedToday} task${completedToday === 1 ? "" : "s"} completed so far. ${
        user.routines.length
          ? `You have ${Math.max(user.routines.length - completedToday, 0)} left to finish your full routine.`
          : "Add a few tasks to start building your rhythm."
      }`,
    },
    {
      title: "Last 30 days",
      body: `${monthlyCompleted} task completions recorded in the last month. Consistency compounds fast when you keep showing up.`,
    },
    {
      title: "Top streak",
      body: bestRoutine
        ? `${bestRoutine.title} is leading with a ${computeStreak(bestRoutine.history)} day streak.`
        : "Your streaks will appear here as soon as you start checking off routines.",
    },
  ];

  container.innerHTML = insights
    .map(
      (insight) => `
        <article class="insight">
          <strong>${escapeHtml(insight.title)}</strong>
          <span>${escapeHtml(insight.body)}</span>
        </article>
      `
    )
    .join("");
}

function renderApp() {
  const user = getCurrentUser();
  if (!user) {
    renderAuth();
    return;
  }

  renderDashboard(user);
}

renderApp();
