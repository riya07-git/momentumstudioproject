const { useEffect, useMemo, useState } = React;

const STORAGE_KEYS = {
  users: "flowforge-users",
  session: "flowforge-session",
};

const DEFAULT_ROUTINES = [
  { title: "Morning planning", time: "07:30", category: "Personal" },
  { title: "Focused work block", time: "10:00", category: "Work" },
  { title: "Workout", time: "18:30", category: "Health" },
];

const DEFAULT_HEALTH = {
  calorieTarget: 2200,
  caloriesConsumed: 1480,
  waterGlasses: 5,
  stepGoal: 10000,
  stepsWalked: 4200,
};

const VIDEO_SOURCES = {
  dashboard: "https://cdn.coverr.co/videos/coverr-woman-working-on-laptop-1560277631057?download=1080p",
  health: "https://cdn.coverr.co/videos/coverr-man-running-on-a-road-1572947315116?download=1080p",
  productivity: "https://cdn.coverr.co/videos/coverr-team-brainstorming-in-an-office-1565001091990?download=1080p",
};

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
  }).format(new Date(`${dateString}T00:00:00`));
}

function formatShortDate(dateString) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(`${dateString}T00:00:00`));
}

function readUsers() {
  return JSON.parse(localStorage.getItem(STORAGE_KEYS.users) || "[]").map((user) => ({
    ...user,
    health: {
      ...DEFAULT_HEALTH,
      ...(user.health || {}),
    },
  }));
}

function writeUsers(users) {
  localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
}

function readSession() {
  return localStorage.getItem(STORAGE_KEYS.session);
}

function writeSession(userId) {
  localStorage.setItem(STORAGE_KEYS.session, userId);
}

function clearSession() {
  localStorage.removeItem(STORAGE_KEYS.session);
}

function createUser({ name, email, password }) {
  return {
    id: createId(),
    name,
    email: email.toLowerCase(),
    password,
    health: { ...DEFAULT_HEALTH },
    routines: DEFAULT_ROUTINES.map((routine) => ({
      id: createId(),
      ...routine,
      createdAt: new Date().toISOString(),
      history: {},
    })),
  };
}

function getCompletionCount(user, dateString) {
  return user.routines.reduce((sum, routine) => sum + (routine.history[dateString] ? 1 : 0), 0);
}

function computeStreak(history) {
  let streak = 0;
  const current = new Date();
  current.setHours(0, 0, 0, 0);

  while (history[formatDateKey(current)]) {
    streak += 1;
    current.setDate(current.getDate() - 1);
  }

  return streak;
}

function getHeatmapDates(days = 140) {
  const dates = [];
  const current = new Date();
  current.setHours(0, 0, 0, 0);

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const next = new Date(current);
    next.setDate(current.getDate() - offset);
    dates.push(formatDateKey(next));
  }

  return dates;
}

function getLevel(count) {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count === 2) return 2;
  if (count === 3) return 3;
  return 4;
}

function clampNumber(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function buildLinePath(values, width, height, padding) {
  if (!values.length) {
    return "";
  }

  const maxValue = Math.max(...values, 1);
  const stepX = values.length > 1 ? (width - padding * 2) / (values.length - 1) : 0;

  return values
    .map((value, index) => {
      const x = padding + index * stepX;
      const y = height - padding - (value / maxValue) * (height - padding * 2);
      return `${index === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");
}

function App() {
  const [users, setUsers] = useState(() => readUsers());
  const [sessionId, setSessionId] = useState(() => readSession());
  const [mode, setMode] = useState("login");
  const [message, setMessage] = useState("");

  useEffect(() => {
    writeUsers(users);
  }, [users]);

  useEffect(() => {
    if (sessionId) {
      writeSession(sessionId);
    } else {
      clearSession();
    }
  }, [sessionId]);

  const currentUser = useMemo(
    () => users.find((user) => user.id === sessionId) || null,
    [users, sessionId]
  );

  function handleLogin(form) {
    const match = users.find(
      (user) => user.email === form.email.toLowerCase() && user.password === form.password
    );

    if (!match) {
      setMessage("We could not match that email and password.");
      return;
    }

    setSessionId(match.id);
    setMessage("");
  }

  function handleSignup(form) {
    const email = form.email.toLowerCase();
    if (users.some((user) => user.email === email)) {
      setMessage("That email is already registered. Please sign in instead.");
      return;
    }

    const nextUser = createUser({ ...form, email });
    setUsers((current) => [...current, nextUser]);
    setSessionId(nextUser.id);
    setMessage("");
  }

  function updateUser(nextUser) {
    setUsers((current) => current.map((user) => (user.id === nextUser.id ? nextUser : user)));
  }

  if (!currentUser) {
    return (
      <div className="shell">
        <section className="auth-layout">
          <div className="brand-panel">
            <p className="eyebrow">Apple-inspired routine tracking</p>
            <h1>Keep your day clear, calm, and measurable.</h1>
            <p className="lede">
              Sign in, manage your daily routine, and watch your progress build up in a GitHub-style
              contribution graph.
            </p>
            <div className="feature-list">
              <article>
                <span>01</span>
                <div>
                  <h2>Structured routine</h2>
                  <p>Add meaningful daily tasks and give each one a clear time and category.</p>
                </div>
              </article>
              <article>
                <span>02</span>
                <div>
                  <h2>Focused dashboard</h2>
                  <p>See today’s progress, streaks, and routines in one place after login.</p>
                </div>
              </article>
              <article>
                <span>03</span>
                <div>
                  <h2>Contribution view</h2>
                  <p>Review consistency over time with a clean GitHub-style heatmap.</p>
                </div>
              </article>
            </div>
          </div>

          <div className="auth-panel">
            <div className="card auth-card">
              <div className="tab-row">
                <button
                  className={`tab-button ${mode === "login" ? "is-active" : ""}`}
                  onClick={() => setMode("login")}
                  type="button"
                >
                  Sign in
                </button>
                <button
                  className={`tab-button ${mode === "signup" ? "is-active" : ""}`}
                  onClick={() => setMode("signup")}
                  type="button"
                >
                  Create account
                </button>
              </div>

              {mode === "login" ? (
                <AuthForm
                  title="Welcome back"
                  subtitle="Use your email and password to open your dashboard."
                  fields={[
                    { key: "email", label: "Email", type: "email", placeholder: "you@example.com" },
                    { key: "password", label: "Password", type: "password", placeholder: "Enter password" },
                  ]}
                  submitLabel="Sign in"
                  onSubmit={handleLogin}
                />
              ) : (
                <AuthForm
                  title="Create your account"
                  subtitle="Get a ready-to-use productivity workspace in seconds."
                  fields={[
                    { key: "name", label: "Full name", type: "text", placeholder: "Your name" },
                    { key: "email", label: "Email", type: "email", placeholder: "you@example.com" },
                    { key: "password", label: "Password", type: "password", placeholder: "Create password" },
                  ]}
                  submitLabel="Create account"
                  onSubmit={handleSignup}
                />
              )}

              <p className="status-message is-error">{message}</p>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return <Dashboard user={currentUser} onLogout={() => setSessionId(null)} onUpdateUser={updateUser} />;
}

function AuthForm({ title, subtitle, fields, submitLabel, onSubmit }) {
  const initialState = fields.reduce((acc, field) => ({ ...acc, [field.key]: "" }), {});
  const [form, setForm] = useState(initialState);

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit(form);
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <h2>{title}</h2>
      <p>{subtitle}</p>
      {fields.map((field) => (
        <label key={field.key}>
          <span>{field.label}</span>
          <input
            type={field.type}
            value={form[field.key]}
            minLength={field.key === "password" ? 4 : undefined}
            placeholder={field.placeholder}
            required
            onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
          />
        </label>
      ))}
      <button type="submit" className="primary-button">
        {submitLabel}
      </button>
    </form>
  );
}

function Dashboard({ user, onLogout, onUpdateUser }) {
  const [activePage, setActivePage] = useState("dashboard");
  const [draft, setDraft] = useState({ title: "", time: "08:00", category: "Personal" });
  const [healthDraft, setHealthDraft] = useState({
    calorieTarget: String(user.health?.calorieTarget ?? DEFAULT_HEALTH.calorieTarget),
    caloriesConsumed: String(user.health?.caloriesConsumed ?? DEFAULT_HEALTH.caloriesConsumed),
    waterGlasses: String(user.health?.waterGlasses ?? DEFAULT_HEALTH.waterGlasses),
    stepGoal: String(user.health?.stepGoal ?? DEFAULT_HEALTH.stepGoal),
    stepsWalked: String(user.health?.stepsWalked ?? DEFAULT_HEALTH.stepsWalked),
  });
  const today = todayKey();
  const completedToday = getCompletionCount(user, today);
  const totalRoutines = user.routines.length;
  const completionRate = totalRoutines ? Math.round((completedToday / totalRoutines) * 100) : 0;
  const activeStreak = user.routines.length
    ? Math.max(...user.routines.map((routine) => computeStreak(routine.history)))
    : 0;
  const heatmapDates = useMemo(() => getHeatmapDates(140), []);
  const last30 = useMemo(
    () => getHeatmapDates(30).reduce((sum, dateString) => sum + getCompletionCount(user, dateString), 0),
    [user]
  );
  const caloriesConsumed = Number(user.health?.caloriesConsumed ?? DEFAULT_HEALTH.caloriesConsumed);
  const calorieTarget = Number(user.health?.calorieTarget ?? DEFAULT_HEALTH.calorieTarget);
  const waterGlasses = Number(user.health?.waterGlasses ?? DEFAULT_HEALTH.waterGlasses);
  const stepGoal = Number(user.health?.stepGoal ?? DEFAULT_HEALTH.stepGoal);
  const stepsWalked = Number(user.health?.stepsWalked ?? DEFAULT_HEALTH.stepsWalked);
  const calorieProgress = calorieTarget ? Math.round((caloriesConsumed / calorieTarget) * 100) : 0;
  const calorieBalance = calorieTarget - caloriesConsumed;
  const stepProgress = stepGoal ? Math.round((stepsWalked / stepGoal) * 100) : 0;
  const waterTarget = 8;
  const waterProgress = Math.round((waterGlasses / waterTarget) * 100);
  const aiHeadline =
    completionRate >= 70
      ? "You are in a strong flow state today."
      : completionRate >= 35
        ? "Your day is underway. A few check-ins will unlock momentum."
        : "Start with one small win and let the dashboard build the rhythm.";

  function addRoutine(event) {
    event.preventDefault();
    if (!draft.title.trim()) {
      return;
    }

    onUpdateUser({
      ...user,
      routines: [
        {
          id: createId(),
          title: draft.title.trim(),
          time: draft.time,
          category: draft.category,
          createdAt: new Date().toISOString(),
          history: {},
        },
        ...user.routines,
      ],
    });

    setDraft({ title: "", time: "08:00", category: "Personal" });
  }

  function toggleRoutine(routineId, checked) {
    onUpdateUser({
      ...user,
      routines: user.routines.map((routine) => {
        if (routine.id !== routineId) {
          return routine;
        }

        const history = { ...routine.history };
        if (checked) {
          history[today] = true;
        } else {
          delete history[today];
        }

        return { ...routine, history };
      }),
    });
  }

  function deleteRoutine(routineId) {
    onUpdateUser({
      ...user,
      routines: user.routines.filter((routine) => routine.id !== routineId),
    });
  }

  function saveHealth(event) {
    event.preventDefault();

    onUpdateUser({
      ...user,
      health: {
        calorieTarget: clampNumber(Number(healthDraft.calorieTarget) || DEFAULT_HEALTH.calorieTarget, 800, 6000),
        caloriesConsumed: clampNumber(
          Number(healthDraft.caloriesConsumed) || 0,
          0,
          6000
        ),
        waterGlasses: clampNumber(Number(healthDraft.waterGlasses) || 0, 0, 24),
        stepGoal: clampNumber(Number(healthDraft.stepGoal) || DEFAULT_HEALTH.stepGoal, 1000, 50000),
        stepsWalked: clampNumber(Number(healthDraft.stepsWalked) || 0, 0, 50000),
      },
    });
  }

  const insightList = [
    {
      title: "Today's pace",
      body: `${completedToday} completed tasks so far. ${
        totalRoutines ? `${Math.max(totalRoutines - completedToday, 0)} routines remain today.` : "Add tasks to begin."
      }`,
    },
    {
      title: "30-day output",
      body: `${last30} task completions were recorded in the last 30 days.`,
    },
    {
      title: "Consistency",
      body: `Your best active streak is ${activeStreak} day${activeStreak === 1 ? "" : "s"}.`,
    },
  ];

  const columns = [];
  for (let index = 0; index < heatmapDates.length; index += 7) {
    columns.push(heatmapDates.slice(index, index + 7));
  }
  const trendDates = getHeatmapDates(14);
  const trendValues = trendDates.map((dateString) => getCompletionCount(user, dateString));
  const lineWidth = 520;
  const lineHeight = 220;
  const linePadding = 20;
  const linePath = buildLinePath(trendValues, lineWidth, lineHeight, linePadding);
  const latestTrend = trendValues[trendValues.length - 1] || 0;
  const previousTrend = trendValues[trendValues.length - 2] || 0;
  const trendDirection =
    latestTrend > previousTrend ? "up" : latestTrend < previousTrend ? "down" : "steady";
  const trendMessage =
    trendDirection === "up"
      ? "Your routine completions are climbing."
      : trendDirection === "down"
        ? "Momentum dipped a bit, but a small reset can lift the curve."
        : "Your pattern is steady right now.";
  const sortedRoutines = [...user.routines].sort((a, b) => a.time.localeCompare(b.time));
  const healthScore = clampNumber(
    Math.round((stepProgress * 0.35) + (waterProgress * 0.25) + (calorieProgress * 0.4)),
    0,
    100
  );
  const completedWork = sortedRoutines.filter((routine) => routine.history[today]).length;
  const focusModes = [
    {
      title: "Morning launch",
      detail: "25 min planning + 50 min deep work + 10 min walk",
    },
    {
      title: "Power block",
      detail: "90 min focus sprint for your hardest task before lunch",
    },
    {
      title: "Reset ritual",
      detail: "Water refill, mobility, and inbox cleanup before the next cycle",
    },
  ];

  return (
    <div className="shell">
      <section className="dashboard-layout">
        <header className="topbar">
          <div>
            <p className="eyebrow">Productivity Tracker</p>
            <h1>Welcome, {user.name}</h1>
            <p className="muted-copy">{formatLongDate(today)}</p>
          </div>
          <div className="topbar-actions">
            <div className="chip">{completionRate}% complete today</div>
            <button className="ghost-button" onClick={onLogout} type="button">
              Logout
            </button>
          </div>
        </header>

        <nav className="dashboard-nav card">
          <button
            type="button"
            className={`nav-pill ${activePage === "dashboard" ? "is-active" : ""}`}
            onClick={() => setActivePage("dashboard")}
          >
            Dashboard
          </button>
          <button
            type="button"
            className={`nav-pill ${activePage === "steps" ? "is-active" : ""}`}
            onClick={() => setActivePage("steps")}
          >
            Health Tracker
          </button>
          <button
            type="button"
            className={`nav-pill ${activePage === "habits" ? "is-active" : ""}`}
            onClick={() => setActivePage("habits")}
          >
            Productivity
          </button>
        </nav>

        {activePage === "dashboard" && (
        <>
        <section className="hero hero-premium card">
          <div className="hero-copy-block">
            <p className="eyebrow">Today at a glance</p>
            <h2>Move through your day with a calmer, brighter flow.</h2>
            <p className="muted-copy">
              Daily tasks, health energy, and consistency signals all live together in one cinematic workspace.
            </p>
            <div className="ai-visuals" aria-hidden="true">
              <div className="ai-orb orb-one"></div>
              <div className="ai-orb orb-two"></div>
              <div className="ai-orb orb-three"></div>
            </div>
            <div className="ai-message-card">
              <span className="ai-badge">AI pulse</span>
              <strong>{aiHeadline}</strong>
              <p>
                {calorieBalance >= 0
                  ? `${calorieBalance} kcal remain in your target window and ${Math.max(totalRoutines - completedToday, 0)} routines are still open.`
                  : `${Math.abs(calorieBalance)} kcal above target, so tonight is a good time for a lighter meal and a quick routine reset.`}
              </p>
            </div>
          </div>
          <div className="hero-stats">
            <article>
              <strong>{completedToday}</strong>
              <span>Tasks completed today</span>
            </article>
            <article>
              <strong>{activeStreak}</strong>
              <span>Best current streak</span>
            </article>
            <article>
              <strong>{totalRoutines}</strong>
              <span>Active routines</span>
            </article>
          </div>
        </section>

        <section className="video-banner card">
          <video autoPlay muted loop playsInline className="video-banner-media" poster="">
            <source src={VIDEO_SOURCES.dashboard} type="video/mp4" />
          </video>
          <div className="video-banner-overlay">
            <span className="video-label">Live focus scene</span>
            <h3>Slide into a calmer work rhythm with motion in the background.</h3>
            <p>Use the dashboard as your launchpad, then move into health or productivity when you need detail.</p>
          </div>
        </section>

        <section className="dashboard-grid dashboard-stack">
          <div className="column column-wide">
            <section className="card dashboard-summary-card">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Health snapshot</p>
                  <h2>Your body metrics, simplified</h2>
                </div>
                <div className="metric metric-strong">Overview only</div>
              </div>

              <div className="quick-stat-grid">
                <article className="health-metric-card dashboard-tint-blue">
                  <span className="health-label">Calories</span>
                  <strong>{caloriesConsumed} / {calorieTarget}</strong>
                </article>
                <article className="health-metric-card dashboard-tint-cyan">
                  <span className="health-label">Water</span>
                  <strong>{waterGlasses} / {waterTarget} glasses</strong>
                </article>
                <article className="health-metric-card dashboard-tint-violet">
                  <span className="health-label">Steps</span>
                  <strong>{stepsWalked} / {stepGoal}</strong>
                </article>
                <article className="health-metric-card dashboard-tint-pink">
                  <span className="health-label">Calorie balance</span>
                  <strong>{calorieBalance >= 0 ? `${calorieBalance} left` : `${Math.abs(calorieBalance)} over`}</strong>
                </article>
              </div>
            </section>

            <section className="card dashboard-summary-card">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Step by step</p>
                  <h2>Use each page for one clear job</h2>
                </div>
              </div>
              <div className="step-guide-grid">
                <article className="guide-card guide-blue">
                  <span className="guide-index">01</span>
                  <strong>Dashboard</strong>
                  <p>Review today’s completion, health snapshot, reminders, and overall momentum.</p>
                </article>
                <article className="guide-card guide-cyan">
                  <span className="guide-index">02</span>
                  <strong>Health Tracker</strong>
                  <p>Update your step count, hydration, and movement progress from one focused page.</p>
                </article>
                <article className="guide-card guide-violet">
                  <span className="guide-index">03</span>
                  <strong>Productivity</strong>
                  <p>Add habits, mark them done, and keep your streaks and consistency moving up.</p>
                </article>
              </div>
            </section>

            <section className="card dashboard-summary-card">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Unique features</p>
                  <h2>Smart modes for the rest of your day</h2>
                </div>
                <div className="metric metric-strong">{healthScore}% health score</div>
              </div>
              <div className="feature-grid">
                {focusModes.map((mode) => (
                  <article className="feature-card" key={mode.title}>
                    <span className="guide-index">{mode.title.slice(0, 2).toUpperCase()}</span>
                    <strong>{mode.title}</strong>
                    <p>{mode.detail}</p>
                  </article>
                ))}
              </div>
            </section>
          </div>

          <div className="column">
            <section className="card">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Progress curve</p>
                  <h2>Your contribution line graph</h2>
                </div>
                <div className="metric metric-strong">{trendDirection}</div>
              </div>
              <div className="line-chart-head">
                <div>
                  <strong>{latestTrend}</strong>
                  <span>tasks completed today</span>
                </div>
                <p>{trendMessage}</p>
              </div>
              <div className="line-chart-card">
                <svg viewBox={`0 0 ${lineWidth} ${lineHeight}`} className="line-chart" role="img" aria-label="Task progress line chart">
                  <defs>
                    <linearGradient id="lineStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#1f8bff" />
                      <stop offset="100%" stopColor="#6f5cff" />
                    </linearGradient>
                    <linearGradient id="lineFill" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="rgba(31,139,255,0.28)" />
                      <stop offset="100%" stopColor="rgba(31,139,255,0.02)" />
                    </linearGradient>
                  </defs>
                  {[0, 1, 2, 3].map((row) => {
                    const y = linePadding + row * ((lineHeight - linePadding * 2) / 3);
                    return <line key={row} x1="20" y1={y} x2={lineWidth - 20} y2={y} className="chart-grid-line" />;
                  })}
                  <path
                    d={`${linePath} L ${lineWidth - linePadding} ${lineHeight - linePadding} L ${linePadding} ${lineHeight - linePadding} Z`}
                    className="chart-area"
                  />
                  <path d={linePath} className="chart-line" />
                  {trendValues.map((value, index) => {
                    const maxValue = Math.max(...trendValues, 1);
                    const stepX = trendValues.length > 1 ? (lineWidth - linePadding * 2) / (trendValues.length - 1) : 0;
                    const x = linePadding + index * stepX;
                    const y = lineHeight - linePadding - (value / maxValue) * (lineHeight - linePadding * 2);
                    return <circle key={trendDates[index]} cx={x} cy={y} r="4.5" className="chart-point" />;
                  })}
                </svg>
                <div className="chart-labels">
                  {trendDates.map((dateString, index) => (
                    <span key={dateString} className={index % 3 === 0 ? "label-visible" : "label-fade"}>
                      {formatShortDate(dateString)}
                    </span>
                  ))}
                </div>
              </div>
            </section>

            <section className="card reminder-card">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Creative reminders</p>
                  <h2>Keep your body in the loop</h2>
                </div>
              </div>
              <div className="reminder-grid">
                <article className="reminder-tile step-tile">
                  <div className="reminder-icon">Steps</div>
                  <strong>{stepsWalked} / {stepGoal}</strong>
                  <p>
                    {stepProgress >= 100
                      ? "Step goal reached. A gentle evening walk can be your cooldown lap."
                      : `${Math.max(stepGoal - stepsWalked, 0)} steps left. Turn one next call or break into a walking moment.`}
                  </p>
                </article>
                <article className="reminder-tile water-tile">
                  <div className="reminder-icon">Water</div>
                  <strong>{waterGlasses} / {waterTarget} glasses</strong>
                  <p>
                    {waterProgress >= 100
                      ? "Hydration goal complete. Your focus engine is nicely topped up."
                      : `Drink another ${Math.max(waterTarget - waterGlasses, 0)} glass${waterTarget - waterGlasses === 1 ? "" : "es"} to refresh your pace.`}
                  </p>
                </article>
              </div>
            </section>

          </div>
        </section>
        </>
        )}

        {activePage === "steps" && (
          <div className="page-stack">
            <section className="card page-hero steps-hero">
              <div>
                <p className="eyebrow">Health tracker</p>
                <h2>Track movement, energy, hydration, and training.</h2>
                <p className="muted-copy">
                  Keep your body metrics together and follow practical exercise suggestions for different muscle groups.
                </p>
              </div>
              <div className="page-highlight-grid">
                <article className="page-highlight">
                  <strong>{stepsWalked}</strong>
                  <span>steps walked</span>
                </article>
                <article className="page-highlight">
                  <strong>{stepProgress}%</strong>
                  <span>goal reached</span>
                </article>
              </div>
            </section>

            <section className="dashboard-grid page-stack-layout">
              <div className="column column-wide">
                <section className="card health-card">
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">Movement tracker</p>
                      <h2>Update your step and hydration stats</h2>
                    </div>
                    <div className="metric metric-strong">{stepProgress}% steps</div>
                  </div>

                  <div className="health-overview">
                    <div className="calorie-ring" style={{ "--ring": `${Math.min(stepProgress, 100)}%` }}>
                      <div className="calorie-ring-inner">
                        <strong>{stepsWalked}</strong>
                        <span>steps logged</span>
                      </div>
                    </div>

                    <div className="health-metrics">
                      <article className="health-metric-card">
                        <span className="health-label">Step goal</span>
                        <strong>{stepGoal}</strong>
                      </article>
                      <article className="health-metric-card">
                        <span className="health-label">Remaining</span>
                        <strong>{Math.max(stepGoal - stepsWalked, 0)}</strong>
                      </article>
                      <article className="health-metric-card">
                        <span className="health-label">Hydration</span>
                        <strong>{waterGlasses} glasses</strong>
                      </article>
                    </div>
                  </div>

                  <form className="health-form" onSubmit={saveHealth}>
                    <label>
                      <span>Step goal</span>
                      <input
                        type="number"
                        min="1000"
                        max="50000"
                        value={healthDraft.stepGoal}
                        onChange={(event) => setHealthDraft({ ...healthDraft, stepGoal: event.target.value })}
                      />
                    </label>
                    <label>
                      <span>Steps walked</span>
                      <input
                        type="number"
                        min="0"
                        max="50000"
                        value={healthDraft.stepsWalked}
                        onChange={(event) => setHealthDraft({ ...healthDraft, stepsWalked: event.target.value })}
                      />
                    </label>
                    <label>
                      <span>Water glasses</span>
                      <input
                        type="number"
                        min="0"
                        max="24"
                        value={healthDraft.waterGlasses}
                        onChange={(event) => setHealthDraft({ ...healthDraft, waterGlasses: event.target.value })}
                      />
                    </label>
                    <label>
                      <span>Calorie target</span>
                      <input
                        type="number"
                        min="800"
                        max="6000"
                        value={healthDraft.calorieTarget}
                        onChange={(event) => setHealthDraft({ ...healthDraft, calorieTarget: event.target.value })}
                      />
                    </label>
                    <label>
                      <span>Calories consumed</span>
                      <input
                        type="number"
                        min="0"
                        max="6000"
                        value={healthDraft.caloriesConsumed}
                        onChange={(event) => setHealthDraft({ ...healthDraft, caloriesConsumed: event.target.value })}
                      />
                    </label>
                    <button type="submit" className="primary-button">
                      Save movement stats
                    </button>
                  </form>
                </section>

                <section className="video-banner card">
                  <video autoPlay muted loop playsInline className="video-banner-media">
                    <source src={VIDEO_SOURCES.health} type="video/mp4" />
                  </video>
                  <div className="video-banner-overlay">
                    <span className="video-label">Movement scene</span>
                    <h3>Keep your health page active, not static.</h3>
                    <p>Update steps, check hydration, and let this page feel like a digital training space.</p>
                  </div>
                </section>

                <section className="card dashboard-summary-card">
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">Recovery pulse</p>
                      <h2>Your body readiness today</h2>
                    </div>
                    <div className="metric metric-strong">{healthScore}% ready</div>
                  </div>
                  <div className="quick-stat-grid">
                    <article className="health-metric-card dashboard-tint-blue">
                      <span className="health-label">Movement status</span>
                      <strong>{stepProgress >= 100 ? "Goal hit" : "Still building"}</strong>
                    </article>
                    <article className="health-metric-card dashboard-tint-cyan">
                      <span className="health-label">Hydration status</span>
                      <strong>{waterProgress >= 100 ? "Well hydrated" : "Needs water"}</strong>
                    </article>
                    <article className="health-metric-card dashboard-tint-violet">
                      <span className="health-label">Fuel balance</span>
                      <strong>{calorieBalance >= 0 ? "Within range" : "Above target"}</strong>
                    </article>
                    <article className="health-metric-card dashboard-tint-pink">
                      <span className="health-label">Best next move</span>
                      <strong>{healthScore >= 75 ? "Strength" : "Walk + mobility"}</strong>
                    </article>
                  </div>
                </section>
              </div>

              <div className="column">
                <section className="card reminder-card">
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">Workout guide</p>
                      <h2>Exercises by body part and timing</h2>
                    </div>
                  </div>
                  <div className="reminder-grid">
                    <article className="reminder-tile step-tile">
                      <div className="reminder-icon">Upper body</div>
                      <strong>Push, pull, and core</strong>
                      <p>Best window: 7:00 AM to 9:00 AM. Try push-ups, rows, shoulder presses, and planks for 35 to 45 minutes.</p>
                    </article>
                    <article className="reminder-tile water-tile">
                      <div className="reminder-icon">Lower body</div>
                      <strong>Leg strength and mobility</strong>
                      <p>Best window: 5:30 PM to 7:30 PM. Use squats, lunges, glute bridges, calf raises, and stretch work for 40 minutes.</p>
                    </article>
                    <article className="reminder-tile step-tile">
                      <div className="reminder-icon">Cardio</div>
                      <strong>Steps, intervals, and endurance</strong>
                      <p>Best window: 6:00 AM to 8:00 AM or 6:00 PM to 7:00 PM. Walk briskly, jog lightly, or cycle for 25 to 35 minutes.</p>
                    </article>
                    <article className="reminder-tile water-tile">
                      <div className="reminder-icon">Recovery</div>
                      <strong>Mobility and hydration</strong>
                      <p>Best window: 8:30 PM to 9:30 PM. Finish with light yoga, spinal mobility, and slow breathing after water and dinner.</p>
                    </article>
                  </div>
                </section>

                <section className="card">
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">Movement ideas</p>
                      <h2>Small ways to add steps</h2>
                    </div>
                  </div>
                  <div className="insight-list">
                    <article className="insight">
                      <strong>Call and walk</strong>
                      <span>Use one meeting or voice note as a walking block and let the steps rise in the background.</span>
                    </article>
                    <article className="insight">
                      <strong>Water loop</strong>
                      <span>Pair each bottle refill with a short corridor loop to reinforce both hydration and movement.</span>
                    </article>
                    <article className="insight">
                      <strong>Reset lap</strong>
                      <span>After 90 minutes of focus, walk for 5 to 8 minutes before you restart your next task.</span>
                    </article>
                  </div>
                </section>
              </div>
            </section>
          </div>
        )}

        {activePage === "habits" && (
          <div className="page-stack">
            <section className="card page-hero habits-hero">
              <div>
                <p className="eyebrow">Productivity tracker</p>
                <h2>Organize the work that moves your day forward.</h2>
                <p className="muted-copy">
                  Use this page as your to-do list for deep work, errands, and daily priorities, then track completion over time.
                </p>
              </div>
              <div className="page-highlight-grid">
                <article className="page-highlight">
                  <strong>{totalRoutines}</strong>
                  <span>habits active</span>
                </article>
                <article className="page-highlight">
                  <strong>{activeStreak}</strong>
                  <span>best streak</span>
                </article>
              </div>
            </section>

            <section className="dashboard-grid page-stack-layout">
              <div className="column column-wide">
                <section className="card">
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">To-do manager</p>
                      <h2>Plan your productivity list</h2>
                    </div>
                  </div>

                  <form className="routine-form" onSubmit={addRoutine}>
                    <label>
                      <span>Task title</span>
                      <input
                        type="text"
                        value={draft.title}
                        placeholder="Morning workout"
                        required
                        onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                      />
                    </label>
                    <label>
                      <span>Time</span>
                      <input
                        type="time"
                        value={draft.time}
                        required
                        onChange={(event) => setDraft({ ...draft, time: event.target.value })}
                      />
                    </label>
                    <label>
                      <span>Category</span>
                      <select
                        value={draft.category}
                        onChange={(event) => setDraft({ ...draft, category: event.target.value })}
                      >
                        <option>Health</option>
                        <option>Work</option>
                        <option>Learning</option>
                        <option>Personal</option>
                      </select>
                    </label>
                    <button type="submit" className="primary-button">
                      Add task
                    </button>
                  </form>

                  <div className="routine-list">
                    {sortedRoutines.length ? (
                      sortedRoutines.map((routine) => {
                        const streak = computeStreak(routine.history);
                        const isComplete = Boolean(routine.history[today]);

                        return (
                          <article className="routine-item" key={routine.id}>
                            <input
                              className="routine-toggle"
                              type="checkbox"
                              checked={isComplete}
                              onChange={(event) => toggleRoutine(routine.id, event.target.checked)}
                            />
                            <div className="routine-copy">
                              <h3>{routine.title}</h3>
                              <div className="routine-meta">
                                <span className="tag">{routine.category}</span>
                                <span className="tag">{routine.time}</span>
                              </div>
                            </div>
                            <div className="routine-stats">
                              <span className="metric">{streak} day streak</span>
                              <button className="delete-button" type="button" onClick={() => deleteRoutine(routine.id)}>
                                Remove
                              </button>
                            </div>
                          </article>
                        );
                      })
                    ) : (
                      <div className="empty-state">No tasks yet. Add your first to-do to start organizing the day.</div>
                    )}
                  </div>
                </section>

                <section className="video-banner card">
                  <video autoPlay muted loop playsInline className="video-banner-media">
                    <source src={VIDEO_SOURCES.productivity} type="video/mp4" />
                  </video>
                  <div className="video-banner-overlay">
                    <span className="video-label">Workflow scene</span>
                    <h3>See your productivity space as a moving system.</h3>
                    <p>Capture tasks, sort your energy, and keep your work visually alive between planning blocks.</p>
                  </div>
                </section>

                <section className="card dashboard-summary-card">
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">Priority pulse</p>
                      <h2>Useful productivity signals</h2>
                    </div>
                    <div className="metric metric-strong">{completedWork} done today</div>
                  </div>
                  <div className="feature-grid">
                    <article className="feature-card">
                      <span className="guide-index">DW</span>
                      <strong>Deep work</strong>
                      <p>Best slot: 9:00 AM to 11:00 AM for your most demanding to-do.</p>
                    </article>
                    <article className="feature-card">
                      <span className="guide-index">AD</span>
                      <strong>Admin sweep</strong>
                      <p>Best slot: 1:30 PM to 2:15 PM for mail, follow-ups, and light tasks.</p>
                    </article>
                    <article className="feature-card">
                      <span className="guide-index">PM</span>
                      <strong>Wrap mode</strong>
                      <p>Best slot: 6:00 PM to 6:20 PM to review wins and prepare tomorrow.</p>
                    </article>
                  </div>
                </section>
              </div>

              <div className="column">
                <section className="card">
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">Progress curve</p>
                      <h2>Productivity consistency over time</h2>
                    </div>
                    <div className="metric metric-strong">{trendDirection}</div>
                  </div>
                  <div className="line-chart-head">
                    <div>
                      <strong>{latestTrend}</strong>
                      <span>tasks completed today</span>
                    </div>
                    <p>{trendMessage}</p>
                  </div>
                  <div className="line-chart-card">
                    <svg viewBox={`0 0 ${lineWidth} ${lineHeight}`} className="line-chart" role="img" aria-label="Task progress line chart">
                      <defs>
                        <linearGradient id="habitLineStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#1f8bff" />
                          <stop offset="100%" stopColor="#6f5cff" />
                        </linearGradient>
                        <linearGradient id="habitLineFill" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="rgba(31,139,255,0.28)" />
                          <stop offset="100%" stopColor="rgba(31,139,255,0.02)" />
                        </linearGradient>
                      </defs>
                      {[0, 1, 2, 3].map((row) => {
                        const y = linePadding + row * ((lineHeight - linePadding * 2) / 3);
                        return <line key={row} x1="20" y1={y} x2={lineWidth - 20} y2={y} className="chart-grid-line" />;
                      })}
                      <path
                        d={`${linePath} L ${lineWidth - linePadding} ${lineHeight - linePadding} L ${linePadding} ${lineHeight - linePadding} Z`}
                        className="chart-area"
                        style={{ fill: "url(#habitLineFill)" }}
                      />
                      <path d={linePath} className="chart-line" style={{ stroke: "url(#habitLineStroke)" }} />
                      {trendValues.map((value, index) => {
                        const maxValue = Math.max(...trendValues, 1);
                        const stepX = trendValues.length > 1 ? (lineWidth - linePadding * 2) / (trendValues.length - 1) : 0;
                        const x = linePadding + index * stepX;
                        const y = lineHeight - linePadding - (value / maxValue) * (lineHeight - linePadding * 2);
                        return <circle key={trendDates[index]} cx={x} cy={y} r="4.5" className="chart-point" />;
                      })}
                    </svg>
                    <div className="chart-labels">
                      {trendDates.map((dateString, index) => (
                        <span key={dateString} className={index % 3 === 0 ? "label-visible" : "label-fade"}>
                          {formatShortDate(dateString)}
                        </span>
                      ))}
                    </div>
                  </div>
                </section>

                <section className="card">
                  <div className="section-heading">
                    <div>
                      <p className="eyebrow">Momentum</p>
                      <h2>Productivity insights</h2>
                    </div>
                  </div>
                  <div className="insight-list">
                    {insightList.map((insight) => (
                      <article className="insight" key={insight.title}>
                        <strong>{insight.title}</strong>
                        <span>{insight.body}</span>
                      </article>
                    ))}
                  </div>
                </section>
              </div>
            </section>
          </div>
        )}
      </section>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
