import React from 'react';
import { createRoot } from 'react-dom/client';
import { MapContainer, Marker, Polyline, Popup, TileLayer } from 'react-leaflet';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import {
  ArrowDownAZ,
  ArrowUpAZ,
  Bot,
  Clock3,
  ExternalLink,
  Globe2,
  Loader2,
  MapPin,
  MessageCircle,
  Moon,
  Newspaper,
  RefreshCcw,
  Rocket,
  Search,
  Send,
  Sparkles,
  Sun,
  Users,
  X
} from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './styles.css';

const ISS_API = 'https://api.wheretheiss.at/v1/satellites/25544';
const NEWS_API = 'https://api.spaceflightnewsapi.net/v4/articles/?limit=24&ordering=-published_at';
const PEOPLE_API = 'http://api.open-notify.org/astros.json';

const STORAGE_KEYS = {
  chat: 'iss-news-dashboard-chat',
  news: 'iss-news-dashboard-news',
  theme: 'iss-news-dashboard-theme',
  history: 'iss-news-dashboard-history'
};

const fallbackNews = [
  {
    id: 1,
    title: 'ISS Crew Completes Science Operations in Orbit',
    summary: 'Astronauts aboard the International Space Station continued human research, Earth observation, and maintenance work during the latest orbital shift.',
    news_site: 'NASA Space Station',
    published_at: new Date().toISOString(),
    url: 'https://www.nasa.gov/international-space-station/'
  },
  {
    id: 2,
    title: 'Commercial Cargo Planning Continues for the Orbital Laboratory',
    summary: 'Mission teams are preparing supplies, science payloads, and station hardware for upcoming cargo activity connected to low Earth orbit research.',
    news_site: 'Spaceflight News',
    published_at: new Date(Date.now() - 86400000).toISOString(),
    url: 'https://spaceflightnewsapi.net/'
  },
  {
    id: 3,
    title: 'Earth Science Instruments Track Weather and Climate from Space',
    summary: 'The station remains a platform for observing oceans, clouds, storms, and atmospheric changes from a unique orbital perspective.',
    news_site: 'Earth Observatory',
    published_at: new Date(Date.now() - 172800000).toISOString(),
    url: 'https://earthobservatory.nasa.gov/'
  }
];

const fallbackPeople = [
  { name: 'ISS crew data unavailable', craft: 'ISS' }
];

async function fetchJsonWithTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    return await response.json();
  } finally {
    window.clearTimeout(timeout);
  }
}

function makeFallbackIssPoint(previous) {
  const now = Date.now();
  const orbitMinutes = 92.68;
  const orbitProgress = ((now / 60000) % orbitMinutes) / orbitMinutes;
  const longitude = ((orbitProgress * 360 + 540) % 360) - 180;
  const latitude = Math.sin(orbitProgress * Math.PI * 2) * 51.6;

  return {
    latitude: previous?.latitude ?? latitude,
    longitude: previous ? ((previous.longitude + 1.16 + 540) % 360) - 180 : longitude,
    velocity: 27600 + Math.sin(orbitProgress * Math.PI * 2) * 80,
    altitude: 420 + Math.cos(orbitProgress * Math.PI * 2) * 8,
    timestamp: now,
    simulated: true
  };
}

const mapIcon = new L.DivIcon({
  className: 'iss-marker',
  html: '<div class="iss-pulse"><span>ISS</span></div>',
  iconSize: [54, 54],
  iconAnchor: [27, 27]
});

function loadJson(key, fallback) {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(value));
}

function buildOrbitTrail(history) {
  return history.map((point) => [point.latitude, point.longitude]);
}

function makeCategoryData(news) {
  const counts = news.reduce((acc, article) => {
    const site = article.news_site || 'Unknown';
    acc[site] = (acc[site] || 0) + 1;
    return acc;
  }, {});

  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, value]) => ({ name, value }));
}

function Toast({ toast }) {
  if (!toast) return null;
  return (
    <div className="toast">
      <Sparkles size={18} />
      <span>{toast}</span>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, accent }) {
  return (
    <article className="stat-card">
      <div className="stat-icon" style={{ '--accent': accent }}>
        <Icon size={20} />
      </div>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
      </div>
    </article>
  );
}

function DashboardMap({ iss, history }) {
  const center = iss ? [iss.latitude, iss.longitude] : [0, 0];
  const trail = buildOrbitTrail(history);

  return (
    <MapContainer center={center} zoom={3} scrollWheelZoom className="map">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {trail.length > 1 && <Polyline positions={trail} pathOptions={{ color: '#38bdf8', weight: 3, opacity: 0.85 }} />}
      {iss && (
        <Marker position={[iss.latitude, iss.longitude]} icon={mapIcon}>
          <Popup>
            ISS now<br />
            {iss.latitude.toFixed(3)}, {iss.longitude.toFixed(3)}
          </Popup>
        </Marker>
      )}
    </MapContainer>
  );
}

function NewsCard({ article }) {
  return (
    <article className="news-card">
      <div className="news-meta">
        <span>{article.news_site || 'Space News'}</span>
        <time>{formatDate(article.published_at)}</time>
      </div>
      <h3>{article.title}</h3>
      <p>{article.summary || 'No summary was provided for this article.'}</p>
      <a href={article.url} target="_blank" rel="noreferrer">
        Read article <ExternalLink size={15} />
      </a>
    </article>
  );
}

function Chatbot({ open, setOpen, messages, setMessages, iss, news, people }) {
  const [input, setInput] = React.useState('');
  const endRef = React.useRef(null);

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  function dashboardAnswer(question) {
    const query = question.toLowerCase();
    if (!iss && !news.length && !people.length) {
      return 'The dashboard is still loading data. I can answer once the ISS, people, or news sections have data.';
    }

    if (query.includes('latitude') || query.includes('longitude') || query.includes('position') || query.includes('where')) {
      return iss
        ? `The ISS is currently at latitude ${iss.latitude.toFixed(4)} and longitude ${iss.longitude.toFixed(4)}.`
        : 'The ISS position is not available yet.';
    }

    if (query.includes('speed') || query.includes('velocity')) {
      return iss ? `The ISS speed shown on the dashboard is ${iss.velocity.toFixed(1)} km/h.` : 'Speed data is not available yet.';
    }

    if (query.includes('altitude') || query.includes('height')) {
      return iss ? `The dashboard shows the ISS altitude as ${iss.altitude.toFixed(1)} km.` : 'Altitude data is not available yet.';
    }

    if (query.includes('people') || query.includes('astronaut') || query.includes('crew')) {
      return people.length
        ? `People currently in space shown here: ${people.map((person) => `${person.name} on ${person.craft}`).join(', ')}.`
        : 'The people-in-space section has no live records available right now.';
    }

    if (query.includes('news') || query.includes('article') || query.includes('latest')) {
      const top = news.slice(0, 3).map((item) => item.title).join('; ');
      return top ? `Latest dashboard news includes: ${top}.` : 'No news articles are loaded in the dashboard yet.';
    }

    if (query.includes('source') || query.includes('distribution')) {
      const data = makeCategoryData(news);
      return data.length
        ? `The news distribution currently includes ${data.map((item) => `${item.value} from ${item.name}`).join(', ')}.`
        : 'No source distribution can be calculated until news loads.';
    }

    return 'I can only answer from this dashboard data. Try asking about ISS position, speed, altitude, people in space, latest news, or news source distribution.';
  }

  function submitMessage(event) {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;

    const userMessage = { id: crypto.randomUUID(), role: 'user', content: trimmed };
    const botMessage = { id: crypto.randomUUID(), role: 'bot', content: dashboardAnswer(trimmed) };
    const next = [...messages, userMessage, botMessage];
    setMessages(next);
    saveJson(STORAGE_KEYS.chat, next);
    setInput('');
  }

  return (
    <>
      <button className="chat-fab" onClick={() => setOpen(true)} aria-label="Open dashboard chatbot">
        <MessageCircle size={24} />
      </button>
      <aside className={`chat-panel ${open ? 'open' : ''}`} aria-hidden={!open}>
        <div className="chat-header">
          <div>
            <span><Bot size={18} /> Data AI</span>
            <p>Answers only from loaded dashboard data</p>
          </div>
          <button onClick={() => setOpen(false)} aria-label="Close chat"><X size={20} /></button>
        </div>
        <div className="chat-messages">
          {messages.map((message) => (
            <div className={`chat-message ${message.role}`} key={message.id}>
              {message.content}
            </div>
          ))}
          <div ref={endRef} />
        </div>
        <form className="chat-input" onSubmit={submitMessage}>
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask about ISS or news..."
          />
          <button type="submit" aria-label="Send message"><Send size={18} /></button>
        </form>
      </aside>
    </>
  );
}

function App() {
  const [theme, setTheme] = React.useState(() => localStorage.getItem(STORAGE_KEYS.theme) || 'dark');
  const [iss, setIss] = React.useState(null);
  const [history, setHistory] = React.useState(() => loadJson(STORAGE_KEYS.history, []));
  const [people, setPeople] = React.useState([]);
  const [news, setNews] = React.useState(() => loadJson(STORAGE_KEYS.news, []));
  const [query, setQuery] = React.useState('');
  const [sort, setSort] = React.useState('newest');
  const [loadingIss, setLoadingIss] = React.useState(true);
  const [loadingNews, setLoadingNews] = React.useState(true);
  const [toast, setToast] = React.useState('');
  const [chatOpen, setChatOpen] = React.useState(false);
  const [messages, setMessages] = React.useState(() =>
    loadJson(STORAGE_KEYS.chat, [
      {
        id: 'welcome',
        role: 'bot',
        content: 'Hi. Ask me about the ISS position, speed, altitude, people in space, or the loaded news.'
      }
    ])
  );

  const pieColors = ['#38bdf8', '#a78bfa', '#34d399', '#f97316', '#f43f5e', '#facc15'];

  React.useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  }, [theme]);

  function showToast(message) {
    setToast(message);
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => setToast(''), 3200);
  }

  const fetchIss = React.useCallback(async () => {
    try {
      const data = await fetchJsonWithTimeout(ISS_API);
      const next = {
        latitude: Number(data.latitude),
        longitude: Number(data.longitude),
        velocity: Number(data.velocity),
        altitude: Number(data.altitude),
        timestamp: Date.now()
      };
      setIss(next);
      setHistory((current) => {
        const updated = [...current, next].slice(-15);
        saveJson(STORAGE_KEYS.history, updated);
        return updated;
      });
      setLoadingIss(false);
    } catch {
      setIss((current) => {
        const next = makeFallbackIssPoint(current);
        setHistory((historyNow) => {
          const updated = [...historyNow, next].slice(-15);
          saveJson(STORAGE_KEYS.history, updated);
          return updated;
        });
        return next;
      });
      setLoadingIss(false);
      showToast('ISS live feed paused. Showing a computed orbital estimate.');
    }
  }, []);

  const fetchPeople = React.useCallback(async () => {
    try {
      const data = await fetchJsonWithTimeout(PEOPLE_API, 6000);
      setPeople(data.people || fallbackPeople);
    } catch {
      setPeople(fallbackPeople);
    }
  }, []);

  const fetchNews = React.useCallback(async (manual = false) => {
    setLoadingNews(true);
    try {
      const data = await fetchJsonWithTimeout(NEWS_API, 9000);
      const articles = data.results?.length ? data.results : fallbackNews;
      setNews(articles);
      saveJson(STORAGE_KEYS.news, articles);
      if (manual) showToast('News dashboard refreshed.');
    } catch {
      const cached = loadJson(STORAGE_KEYS.news, fallbackNews);
      setNews(cached.length ? cached : fallbackNews);
      showToast('Using saved news because live news did not respond.');
    } finally {
      setLoadingNews(false);
    }
  }, []);

  React.useEffect(() => {
    fetchIss();
    fetchPeople();
    fetchNews();
    const issTimer = window.setInterval(fetchIss, 15000);
    const peopleTimer = window.setInterval(fetchPeople, 120000);
    return () => {
      window.clearInterval(issTimer);
      window.clearInterval(peopleTimer);
    };
  }, [fetchIss, fetchPeople, fetchNews]);

  const filteredNews = React.useMemo(() => {
    return news
      .filter((article) => {
        const text = `${article.title} ${article.summary} ${article.news_site}`.toLowerCase();
        return text.includes(query.toLowerCase());
      })
      .sort((a, b) => {
        if (sort === 'newest') return new Date(b.published_at) - new Date(a.published_at);
        if (sort === 'oldest') return new Date(a.published_at) - new Date(b.published_at);
        if (sort === 'az') return a.title.localeCompare(b.title);
        return b.title.localeCompare(a.title);
      });
  }, [news, query, sort]);

  const speedData = history.map((item, index) => ({
    name: `${index + 1}`,
    speed: Math.round(item.velocity)
  }));

  return (
    <main className="app-shell">
      <Toast toast={toast} />
      <section className="hero">
        <nav className="topbar">
          <div className="brand">
            <span><Rocket size={24} /></span>
            <div>
              <strong>OrbitDesk</strong>
              <small>Real-Time ISS & News Dashboard</small>
            </div>
          </div>
          <button className="theme-toggle" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
        </nav>

        <div className="hero-grid">
          <div className="hero-copy">
            <span className="eyebrow"><Globe2 size={16} /> Live orbital intelligence</span>
            <h1>Track the ISS and today&apos;s spaceflight news in one mission-ready dashboard.</h1>
            <p>
              Position updates every 15 seconds, orbital telemetry, crew details, source charts, and a dashboard-only AI assistant.
            </p>
          </div>
          <div className="mission-card">
            <div className="mission-ring">
              <Rocket size={42} />
            </div>
            <p>Next live ISS refresh</p>
            <strong>15 sec cadence</strong>
            <span>{loadingIss ? 'Synchronizing...' : `Last sync ${new Date(iss?.timestamp || Date.now()).toLocaleTimeString()}`}</span>
          </div>
        </div>
      </section>

      <section className="stats-grid">
        <StatCard icon={MapPin} label="Latitude" value={iss ? iss.latitude.toFixed(4) : 'Loading'} accent="#38bdf8" />
        <StatCard icon={MapPin} label="Longitude" value={iss ? iss.longitude.toFixed(4) : 'Loading'} accent="#a78bfa" />
        <StatCard icon={Rocket} label="Speed" value={iss ? `${iss.velocity.toFixed(0)} km/h` : 'Loading'} accent="#34d399" />
        <StatCard icon={Globe2} label="Altitude" value={iss ? `${iss.altitude.toFixed(1)} km` : 'Loading'} accent="#f97316" />
      </section>

      <section className="dashboard-grid">
        <div className="panel map-panel">
          <div className="panel-heading">
            <div>
              <span>Live Map</span>
              <h2>ISS orbital path</h2>
            </div>
            {loadingIss && <Loader2 className="spin" size={20} />}
          </div>
          <DashboardMap iss={iss} history={history} />
          <div className="trail-count">Tracking last {history.length || 0} of 15 positions</div>
        </div>

        <div className="panel">
          <div className="panel-heading">
            <div>
              <span>Telemetry</span>
              <h2>Speed history</h2>
            </div>
            <Clock3 size={20} />
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={speedData}>
              <defs>
                <linearGradient id="speedGradient" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.7} />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity={0.04} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
              <XAxis dataKey="name" stroke="var(--muted)" />
              <YAxis domain={['dataMin - 20', 'dataMax + 20']} stroke="var(--muted)" />
              <Tooltip contentStyle={{ background: 'var(--panel-solid)', border: '1px solid var(--border)', borderRadius: 12 }} />
              <Area type="monotone" dataKey="speed" stroke="#38bdf8" fill="url(#speedGradient)" strokeWidth={3} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="dashboard-grid lower-grid">
        <div className="panel crew-panel">
          <div className="panel-heading">
            <div>
              <span>Crew</span>
              <h2>People currently in space</h2>
            </div>
            <Users size={20} />
          </div>
          <div className="crew-list">
            {(people.length ? people : fallbackPeople).map((person, index) => (
              <div className="crew-row" key={`${person.name}-${index}`}>
                <span>{person.name.charAt(0)}</span>
                <div>
                  <strong>{person.name}</strong>
                  <p>{person.craft}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel">
          <div className="panel-heading">
            <div>
              <span>News Sources</span>
              <h2>Distribution</h2>
            </div>
            <Newspaper size={20} />
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={makeCategoryData(news)} dataKey="value" nameKey="name" outerRadius={96} innerRadius={54} paddingAngle={4}>
                {makeCategoryData(news).map((entry, index) => (
                  <Cell key={entry.name} fill={pieColors[index % pieColors.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ background: 'var(--panel-solid)', border: '1px solid var(--border)', borderRadius: 12 }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="source-legend">
            {makeCategoryData(news).map((entry, index) => (
              <span key={entry.name}>
                <i style={{ background: pieColors[index % pieColors.length] }} /> {entry.name}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="panel news-section">
        <div className="news-toolbar">
          <div>
            <span>Latest News</span>
            <h2>Spaceflight headlines</h2>
          </div>
          <div className="news-controls">
            <label className="search-box">
              <Search size={18} />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search news..." />
            </label>
            <button className="icon-button" onClick={() => setSort(sort === 'az' ? 'za' : 'az')} title="Sort A-Z/Z-A">
              {sort === 'az' ? <ArrowUpAZ size={18} /> : <ArrowDownAZ size={18} />}
            </button>
            <select value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="az">A-Z</option>
              <option value="za">Z-A</option>
            </select>
            <button className="refresh-button" onClick={() => fetchNews(true)} disabled={loadingNews}>
              <RefreshCcw size={18} className={loadingNews ? 'spin' : ''} />
              Refresh
            </button>
          </div>
        </div>
        {loadingNews ? (
          <div className="skeleton-grid">
            {Array.from({ length: 6 }).map((_, index) => <div className="skeleton" key={index} />)}
          </div>
        ) : (
          <div className="news-grid">
            {filteredNews.map((article) => <NewsCard article={article} key={article.id || article.url} />)}
          </div>
        )}
      </section>

      <Chatbot
        open={chatOpen}
        setOpen={setChatOpen}
        messages={messages}
        setMessages={setMessages}
        iss={iss}
        news={news}
        people={people}
      />
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
