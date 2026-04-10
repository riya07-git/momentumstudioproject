const state = {
  data: null,
  focus: {
    remainingSeconds: 25 * 60,
    timerId: null,
  },
};

const menuButton = document.getElementById("menuButton");
const sidebar = document.getElementById("sidebar");

function $(id) {
  return document.getElementById(id);
}

function setText(id, value) {
  const element = $(id);
  if (element) {
    element.textContent = value;
  }
}

function setWidth(id, value) {
  const element = $(id);
  if (element) {
    element.style.width = `${Math.max(0, Math.min(100, value))}%`;
  }
}

function formatPercent(value) {
  return `${Math.round(value)}%`;
}

function clampPercent(current, goal) {
  if (!goal) {
    return 0;
  }
  return (current / goal) * 100;
}

function request(path, options = {}) {
  return fetch(path, {
    headers: {
      "Content-Type": "application/json",
    },
    ...options,
  }).then(async (response) => {
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || "Request failed");
    }
    return payload;
  });
}

function loadState() {
  return request("/api/state").then((data) => {
    state.data = data;
    renderApp();
    return data;
  });
}

function renderProfile(profile) {
  document.querySelectorAll("#profileName").forEach((element) => {
    element.textContent = profile.name;
  });
}

function renderTasks(tasks, targetId, withActions = false) {
  const list = $(targetId);
  if (!list) {
    return;
  }

  list.innerHTML = tasks
    .map(
      (task) => `
        <li class="task-item">
          <label>
            <input type="checkbox" data-task-toggle="${task.id}" ${task.done ? "checked" : ""} />
            <span class="${task.done ? "task-done" : ""}">${task.title}</span>
          </label>
          <div class="task-actions">
            <span class="task-tag">${task.category}</span>
            ${withActions ? `<button class="ghost-btn compact-btn" type="button" data-task-delete="${task.id}">Delete</button>` : ""}
          </div>
        </li>
      `,
    )
    .join("");
}

function renderTimeline(items, targetId, labelKey = "timeLabel") {
  const container = $(targetId);
  if (!container) {
    return;
  }

  container.innerHTML = items
    .map(
      (item) => `
        <article class="timeline-item">
          <div class="timeline-dot"></div>
          <div>
            <p class="timeline-time">${item[labelKey] || item.timeWindow || item.bodyPart || "Update"}</p>
            <strong>${item.title}</strong>
            <p>${item.detail}</p>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderHealth(stats) {
  const stepsPercent = clampPercent(stats.steps, stats.stepGoal);
  const waterPercent = clampPercent(stats.water, stats.waterGoal);
  const sleepPercent = clampPercent(stats.sleep, stats.sleepGoal);
  const caloriePercent = clampPercent(stats.calories, stats.calorieGoal);
  const sync = (stepsPercent + waterPercent + sleepPercent + caloriePercent) / 4;

  setText("syncScore", formatPercent(sync));
  setText("healthSyncScore", formatPercent(sync));
  setText("stepsValue", stats.steps.toLocaleString());
  setText("waterValue", `${stats.water.toFixed(1)}L`);
  setText("sleepValue", `${Math.floor(stats.sleep)}h ${Math.round((stats.sleep % 1) * 60)}m`);
  setText("calorieValue", stats.calories.toLocaleString());
  setText("stepsMeta", `${Math.max(0, stats.stepGoal - stats.steps).toLocaleString()} remaining today`);
  setText("waterMeta", `${Math.max(0, stats.waterGoal - stats.water).toFixed(1)}L to target`);
  setText("sleepMeta", `${Math.max(0, stats.sleepGoal - stats.sleep).toFixed(1)}h to recovery goal`);
  setText("calorieMeta", `${Math.max(0, stats.calorieGoal - stats.calories).toLocaleString()} kcal remaining`);
  setWidth("stepsBar", stepsPercent);
  setWidth("waterBar", waterPercent);
  setWidth("sleepBar", sleepPercent);
  setWidth("calorieBar", caloriePercent);

  setText("healthStepsValue", stats.steps.toLocaleString());
  setText("healthWaterValue", `${stats.water.toFixed(1)}L`);
  setText("healthSleepValue", `${stats.sleep.toFixed(1)}h`);
  setText("healthCaloriesValue", stats.calories.toLocaleString());
  setText("healthStepsMeta", `${formatPercent(stepsPercent)} of ${stats.stepGoal.toLocaleString()} goal`);
  setText("healthWaterMeta", `${formatPercent(waterPercent)} of ${stats.waterGoal.toFixed(1)}L goal`);
  setText("healthSleepMeta", `${formatPercent(sleepPercent)} of ${stats.sleepGoal.toFixed(1)}h goal`);
  setText("healthCaloriesMeta", `${formatPercent(caloriePercent)} of ${stats.calorieGoal.toLocaleString()} goal`);
  setWidth("healthStepsBar", stepsPercent);
  setWidth("healthWaterBar", waterPercent);
  setWidth("healthSleepBar", sleepPercent);
  setWidth("healthCaloriesBar", caloriePercent);

  if ($("stepsInput")) {
    $("stepsInput").value = stats.steps;
    $("stepGoalInput").value = stats.stepGoal;
    $("waterInput").value = stats.water;
    $("waterGoalInput").value = stats.waterGoal;
    $("sleepInput").value = stats.sleep;
    $("sleepGoalInput").value = stats.sleepGoal;
    $("caloriesInput").value = stats.calories;
    $("calorieGoalInput").value = stats.calorieGoal;
  }
}

function renderHabits(habits) {
  const container = $("habitList");
  const bestStreak = habits.length ? Math.max(...habits.map((habit) => habit.streak)) : 0;
  const completed = habits.filter((habit) => habit.completedToday).length;

  setText("habitStreakValue", `${bestStreak} days`);
  setText("habitCompletionValue", formatPercent(habits.length ? (completed / habits.length) * 100 : 0));

  if (!container) {
    return;
  }

  container.innerHTML = habits
    .map(
      (habit) => `
        <article class="habit-card" style="--habit-accent: ${habit.accent}">
          <div>
            <p class="timeline-time">Streak ${habit.streak} days</p>
            <strong>${habit.name}</strong>
          </div>
          <button class="${habit.completedToday ? "btn" : "ghost-btn"} compact-btn" type="button" data-habit-toggle="${habit.id}">
            ${habit.completedToday ? "Done Today" : "Mark Done"}
          </button>
        </article>
      `,
    )
    .join("");
}

function renderFocus(focusSessions) {
  const totalMinutes = focusSessions.reduce((sum, item) => sum + item.minutes, 0);
  const longestSession = focusSessions.reduce((max, item) => Math.max(max, item.minutes), 0);
  const weeklyGoal = 300;
  const progress = clampPercent(totalMinutes, weeklyGoal);

  setText("focusMinutesValue", `${totalMinutes} min`);
  setText("focusSessionsValue", String(focusSessions.length));
  setText("focusLongestValue", `${longestSession} min`);
  setText("focusGoalValue", formatPercent(progress));
  setWidth("focusGoalBar", progress);

  renderTimeline(
    focusSessions.map((session) => ({
      timeLabel: session.dayLabel,
      title: session.title,
      detail: `${session.minutes} minutes | ${session.tag}`,
    })),
    "focusSessionList",
  );
}

function renderJournal(entries) {
  const container = $("journalList");
  if (!container) {
    return;
  }

  container.innerHTML = entries
    .map(
      (entry) => `
        <article class="journal-card glass-panel">
          <p class="timeline-time">${entry.entryDate}</p>
          <strong>${entry.mood}</strong>
          <p>${entry.highlight}</p>
        </article>
      `,
    )
    .join("");
}

function renderScenes(scenes) {
  const container = $("sceneGrid");
  if (!container) {
    return;
  }

  container.innerHTML = scenes
    .map(
      (scene) => `
        <article class="scene-card glass-card">
          <div class="scene-media">
            <iframe
              src="${scene.videoUrl}"
              title="${scene.title}"
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowfullscreen
            ></iframe>
            <div class="scene-glow"></div>
          </div>
          <div class="scene-copy">
            <p class="timeline-time">${scene.durationLabel}</p>
            <strong>${scene.title}</strong>
            <p>${scene.description}</p>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderDatabase(database) {
  setText("databaseStatus", database.file);
  setText("databaseHealthValue", String(database.tableCounts.health_stats));
  setText("databaseTaskValue", String(database.tableCounts.tasks));
  setText("databaseTimelineValue", String(database.tableCounts.timeline));
  setText("databaseFocusValue", String(database.tableCounts.focus_sessions));
  setText("databaseHabitValue", String(database.tableCounts.habits));
  setText("databaseJournalValue", String(database.tableCounts.journal_entries));

  const table = $("databasePreview");
  if (!table) {
    return;
  }

  table.innerHTML = database.preview
    .map(
      (row) => `
        <tr>
          <td>${row.tableName}</td>
          <td>${row.summary}</td>
        </tr>
      `,
    )
    .join("");
}

function renderDashboard(tasks, habits, scenes) {
  const completed = tasks.filter((task) => task.done).length;
  const completion = tasks.length ? (completed / tasks.length) * 100 : 0;
  renderTasks(tasks, "dashboardTaskList", false);
  setText("taskCompletionValue", formatPercent(completion));
  setWidth("taskCompletionBar", completion);
  setText("productivityCompletion", formatPercent(completion));
  setText("sceneCountValue", `${scenes.length} scenes`);
  setText("habitPulseValue", `${habits.filter((habit) => habit.completedToday).length}/${habits.length}`);
}

function renderApp() {
  if (!state.data) {
    return;
  }

  renderProfile(state.data.profile);
  renderHealth(state.data.stats);
  renderDashboard(state.data.tasks, state.data.habits || [], state.data.focusScenes || []);
  renderTasks(state.data.tasks, "productivityTaskList", true);
  renderTimeline(state.data.timeline, "timelineList");
  renderTimeline(state.data.workouts, "workoutList", "bodyPart");
  renderFocus(state.data.focusSessions || []);
  renderHabits(state.data.habits || []);
  renderJournal(state.data.journalEntries || []);
  renderScenes(state.data.focusScenes || []);
  renderDatabase(state.data.database);
}

function renderFocusTime() {
  const timerDisplay = $("timerDisplay");
  if (!timerDisplay) {
    return;
  }
  const minutes = String(Math.floor(state.focus.remainingSeconds / 60)).padStart(2, "0");
  const seconds = String(state.focus.remainingSeconds % 60).padStart(2, "0");
  timerDisplay.textContent = `${minutes}:${seconds}`;
}

function toggleFocusTimer() {
  const startTimer = $("startTimer");
  if (!startTimer) {
    return;
  }

  if (state.focus.timerId) {
    clearInterval(state.focus.timerId);
    state.focus.timerId = null;
    startTimer.textContent = "Start";
    return;
  }

  startTimer.textContent = "Pause";
  state.focus.timerId = setInterval(() => {
    if (state.focus.remainingSeconds <= 0) {
      clearInterval(state.focus.timerId);
      state.focus.timerId = null;
      startTimer.textContent = "Start";
      return;
    }
    state.focus.remainingSeconds -= 1;
    renderFocusTime();
  }, 1000);
}

function resetFocusTimer() {
  const startTimer = $("startTimer");
  if (state.focus.timerId) {
    clearInterval(state.focus.timerId);
    state.focus.timerId = null;
  }
  state.focus.remainingSeconds = 25 * 60;
  if (startTimer) {
    startTimer.textContent = "Start";
  }
  renderFocusTime();
}

function bindMenu() {
  if (menuButton && sidebar) {
    menuButton.addEventListener("click", () => {
      sidebar.classList.toggle("is-open");
    });
  }
}

function bindHealthForm() {
  const form = $("healthForm");
  if (!form) {
    return;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    state.data = await request("/api/stats", {
      method: "POST",
      body: JSON.stringify({
        steps: Number($("stepsInput").value),
        stepGoal: Number($("stepGoalInput").value),
        water: Number($("waterInput").value),
        waterGoal: Number($("waterGoalInput").value),
        sleep: Number($("sleepInput").value),
        sleepGoal: Number($("sleepGoalInput").value),
        calories: Number($("caloriesInput").value),
        calorieGoal: Number($("calorieGoalInput").value),
      }),
    });
    renderApp();
  });
}

function bindTaskForm() {
  const form = $("taskForm");
  if (!form) {
    return;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    state.data = await request("/api/tasks", {
      method: "POST",
      body: JSON.stringify({
        title: $("taskTitleInput").value,
        category: $("taskCategoryInput").value,
      }),
    });
    form.reset();
    renderApp();
  });
}

function bindFocusControls() {
  const startTimer = $("startTimer");
  const resetTimer = $("resetTimer");
  const focusForm = $("focusForm");

  if (startTimer) {
    startTimer.addEventListener("click", toggleFocusTimer);
  }
  if (resetTimer) {
    resetTimer.addEventListener("click", resetFocusTimer);
  }
  if (focusForm) {
    focusForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      state.data = await request("/api/focus-sessions", {
        method: "POST",
        body: JSON.stringify({
          title: $("focusTitleInput").value,
          minutes: Number($("focusMinutesInput").value),
          tag: $("focusTagInput").value,
          dayLabel: $("focusDayInput").value,
        }),
      });
      focusForm.reset();
      renderApp();
    });
  }
}

function bindJournalForm() {
  const form = $("journalForm");
  if (!form) {
    return;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    state.data = await request("/api/journal", {
      method: "POST",
      body: JSON.stringify({
        mood: $("journalMoodInput").value,
        highlight: $("journalHighlightInput").value,
        entryDate: $("journalDateInput").value,
      }),
    });
    form.reset();
    renderApp();
  });
}

function bindGlobalActions() {
  document.addEventListener("click", async (event) => {
    const toggleId = event.target.getAttribute("data-task-toggle");
    const deleteId = event.target.getAttribute("data-task-delete");
    const habitId = event.target.getAttribute("data-habit-toggle");

    if (habitId) {
      state.data = await request(`/api/habits/${habitId}`, { method: "POST" });
      renderApp();
      return;
    }

    if (!toggleId && !deleteId) {
      return;
    }

    const id = toggleId || deleteId;
    const action = toggleId ? "toggle" : "delete";
    state.data = await request(`/api/tasks/${id}`, {
      method: "POST",
      body: JSON.stringify({ action }),
    });
    renderApp();
  });
}

bindMenu();
bindHealthForm();
bindTaskForm();
bindFocusControls();
bindJournalForm();
bindGlobalActions();
renderFocusTime();
loadState().catch((error) => {
  console.error(error);
});
