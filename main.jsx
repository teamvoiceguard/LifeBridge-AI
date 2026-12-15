import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup
} from 'react-leaflet';

import L from 'leaflet';

import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  Building2,
  CheckCircle2,
  ClipboardList,
  Globe2,
  HeartHandshake,
  LogOut,
  MapPin,
  ShieldCheck,
  Users,
  Plus,
  Send
} from 'lucide-react';

import 'leaflet/dist/leaflet.css';
import './style.css';


const API =
  import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';


const icon = L.divIcon({
  className: 'pin',
  html: '<span></span>',
  iconSize: [18, 18]
});


function getSavedUser() {
  try {
    return JSON.parse(localStorage.getItem('lb_user') || 'null');
  } catch {
    return null;
  }
}


function App() {

  const [token, setToken] = useState(
    localStorage.getItem('lb_token') || ''
  );

  const [user, setUser] = useState(getSavedUser);

  const [page, setPage] = useState('Overview');

  const [busy, setBusy] = useState(false);

  const [authMode, setAuthMode] = useState('login');

  const [notice, setNotice] = useState('');

  const [sos, setSos] = useState([]);

  const [dir, setDir] = useState([]);

  const [form, setForm] = useState({
    category: 'Medical',
    description: '',
    location: '',
    share_location: false
  });

  const [question, setQuestion] = useState(
    'What should I do during a flood?'
  );

  const [guide, setGuide] = useState(null);

  const [entry, setEntry] = useState({
    name: '',
    kind: 'Hospital',
    address: '',
    phone: '',
    verified: false
  });

  const [auth, setAuth] = useState({
    name: '',
    email: '',
    password: ''
  });


  // API HEADERS

  const headers = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  });


  // API REQUEST

  async function request(path, opts = {}) {

    let response;

    try {

      response = await fetch(API + path, {
        ...opts,

        headers: {
          ...headers(),
          ...(opts.headers || {})
        }
      });

    } catch {

      throw new Error(
        'Backend server is not running. Start your Python backend first.'
      );

    }

    let data = {};

    try {
      data = await response.json();
    } catch {
      data = {};
    }

    if (!response.ok) {
      throw new Error(
        data.detail || 'Something went wrong.'
      );
    }

    return data;
  }


  // LOGOUT

  function logout() {

    localStorage.removeItem('lb_token');
    localStorage.removeItem('lb_user');

    setToken('');
    setUser(null);

    setPage('Overview');

    setNotice('You have signed out.');

  }


  // LOGIN / REGISTER

  async function signIn(e) {

    e.preventDefault();

    setBusy(true);
    setNotice('');

    try {

      const response = await fetch(
        API + `/api/auth/${authMode === 'register' ? 'register' : 'login'}`,
        {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json'
          },

          body: JSON.stringify(auth)
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || 'Could not sign in.'
        );
      }

      if (!data.token || !data.user) {
        throw new Error(
          'Invalid authentication response from backend.'
        );
      }

      setToken(data.token);
      setUser(data.user);

      localStorage.setItem('lb_token', data.token);

      localStorage.setItem(
        'lb_user',
        JSON.stringify(data.user)
      );

      setPage('Overview');

    } catch (error) {

      setNotice(error.message);

    } finally {

      setBusy(false);

    }

  }


  // REFRESH DATA

  async function refresh() {

    try {

      const [sosData, directoryData] = await Promise.all([

        request('/api/sos'),

        request('/api/directory')

      ]);

      setSos(Array.isArray(sosData) ? sosData : []);

      setDir(
        Array.isArray(directoryData) ? directoryData : []
      );

    } catch (error) {

      setNotice(error.message);

    }

  }


  useEffect(() => {

    if (token) {
      refresh();
    }

  }, [token]);


  // SOS SUBMISSION

  async function submitSOS(e) {

    e.preventDefault();

    setBusy(true);

    try {

      const data = await request('/api/sos', {

        method: 'POST',

        body: JSON.stringify(form)

      });

      setNotice(
        `SOS #${data.id} recorded in demo system. This does not contact emergency services.`
      );

      setForm(previous => ({
        ...previous,
        description: ''
      }));

      await refresh();

    } catch (error) {

      setNotice(error.message);

    } finally {

      setBusy(false);

    }

  }


  // AI ASSISTANT

  async function askAI(e) {

    e.preventDefault();

    setBusy(true);
    setGuide(null);

    try {

      const data = await request('/api/ai/guide', {

        method: 'POST',

        body: JSON.stringify({
          question,
          language: 'English'
        })

      });

      setGuide(data);

    } catch (error) {

      setNotice(error.message);

    } finally {

      setBusy(false);

    }

  }


  // UPDATE SOS STATUS

  async function changeStatus(id, status) {

    try {

      await request(`/api/sos/${id}`, {

        method: 'PATCH',

        body: JSON.stringify({
          status
        })

      });

      await refresh();

      setNotice('SOS status updated.');

    } catch (error) {

      setNotice(error.message);

    }

  }


  // ADD DIRECTORY

  async function addDirectory(e) {

    e.preventDefault();

    try {

      await request('/api/directory', {

        method: 'POST',

        body: JSON.stringify(entry)

      });

      setEntry({
        name: '',
        kind: 'Hospital',
        address: '',
        phone: '',
        verified: false
      });

      await refresh();

      setNotice('Directory entry saved.');

    } catch (error) {

      setNotice(error.message);

    }

  }


  // AUTHENTICATION SCREEN

  if (!token) {

    return (

      <div className="auth-shell">

        <div className="auth-art">

          <div className="brand">

            <div className="brand-icon">
              <HeartHandshake />
            </div>

            <span>
              LIFEBRIDGE
              <span className="blue"> AI</span>
            </span>

          </div>


          <div className="auth-copy">

            <div className="eyebrow">
              HUMANITY • RESILIENCE • ACTION
            </div>

            <h1>
              When every moment
              <br />
              matters, <em>connect.</em>
            </h1>

            <p>
              A unified humanitarian assistance platform
              for preparedness, community support and
              coordinated information.
            </p>

            <div className="auth-stat">

              <span><b>01</b> Community first</span>

              <span><b>02</b> Verified information</span>

              <span><b>03</b> Human-led response</span>

            </div>

          </div>


          <div className="auth-foot">
            CONNECTING HUMANITY. SUPPORTING COMMUNITIES.
          </div>

        </div>


        <form className="auth-card" onSubmit={signIn}>

          <div className="mobile-brand">
            LIFEBRIDGE <b>AI</b>
          </div>

          <div className="eyebrow">
            WELCOME TO LIFEBRIDGE
          </div>

          <h2>
            {authMode === 'login'
              ? 'Welcome back'
              : 'Create your account'}
          </h2>

          <p className="muted">
            {authMode === 'login'
              ? 'Sign in to access your community dashboard.'
              : 'Join the community assistance platform.'}
          </p>


          {authMode === 'register' && (

            <label>
              Full name

              <input
                required
                minLength={2}
                value={auth.name}
                onChange={e =>
                  setAuth({
                    ...auth,
                    name: e.target.value
                  })
                }
                placeholder="Your name"
              />

            </label>

          )}


          <label>
            Email address

            <input
              required
              type="email"
              value={auth.email}
              onChange={e =>
                setAuth({
                  ...auth,
                  email: e.target.value
                })
              }
              placeholder="you@example.com"
            />

          </label>


          <label>
            Password

            <input
              required
              minLength={8}
              type="password"
              value={auth.password}
              onChange={e =>
                setAuth({
                  ...auth,
                  password: e.target.value
                })
              }
              placeholder="At least 8 characters"
            />

          </label>


          {notice && (
            <div className="notice">
              {notice}
            </div>
          )}


          <button
            className="primary full"
            disabled={busy}
          >

            {busy
              ? 'Please wait...'
              : authMode === 'login'
                ? 'Sign in'
                : 'Create account'}

            <ArrowRight size={17} />

          </button>


          <p className="switch">

            {authMode === 'login'
              ? "Don't have an account?"
              : 'Already registered?'}

            <button
              type="button"
              onClick={() => {

                setAuthMode(
                  authMode === 'login'
                    ? 'register'
                    : 'login'
                );

                setNotice('');

              }}
            >

              {authMode === 'login'
                ? 'Create account'
                : 'Sign in'}

            </button>

          </p>


          <div className="auth-warning">

            <ShieldCheck size={16} />

            Prototype accounts are stored in the project
            database. Use a test password.

          </div>

        </form>

      </div>

    );

  }


  // NAVIGATION

  const nav = [

    ['Overview', Activity],

    ['Emergency SOS', AlertTriangle],

    ['AI Assistant', BrainCircuit],

    ['Live Map', MapPin],

    ['Volunteers', Users],

    ['Hospitals & Shelters', Building2],

    ...(user?.role === 'admin'
      ? [['Admin Center', ShieldCheck]]
      : [])

  ];


  // MAIN DASHBOARD

  return (

    <div className="app">

      <aside className="sidebar">

        <div className="brand">

          <div className="brand-icon">
            <HeartHandshake />
          </div>

          <span>
            LIFEBRIDGE
            <span className="blue"> AI</span>
          </span>

        </div>


        <div className="workspace">
          HUMANITARIAN ECOSYSTEM
        </div>


        <nav>

          {nav.map(([name, Icon]) => (

            <button
              key={name}
              className={page === name ? 'active' : ''}
              onClick={() => setPage(name)}
            >

              <Icon size={18} />

              {name}

              {name === 'Emergency SOS' && (
                <i className="nav-dot" />
              )}

            </button>

          ))}

        </nav>


        <div className="side-bottom">

          <div className="safety">

            <ShieldCheck size={18} />

            <div>
              <b>Safety first</b>
              <small>Human-led response</small>
            </div>

          </div>


          <div className="profile">

            <div className="avatar">
              {user?.name?.[0]?.toUpperCase()}
            </div>

            <div className="profile-text">

              <b>{user?.name}</b>

              <small>{user?.role}</small>

            </div>

            <button
              className="icon-btn"
              onClick={logout}
              title="Sign out"
            >
              <LogOut size={17} />
            </button>

          </div>

        </div>

      </aside>


      <main className="main">

        <header className="topbar">

          <div>

            <div className="crumb">
              PLATFORM <span>/</span> {page.toUpperCase()}
            </div>

            <h2>{page}</h2>

          </div>


          <div className="top-actions">

            <span className="status">
              <i /> SYSTEM ONLINE
            </span>

            <div className="avatar">
              {user?.name?.[0]?.toUpperCase()}
            </div>

          </div>

        </header>


        <div className="content">


          {notice && (

            <div className="notice global-notice">

              {notice}

              <button onClick={() => setNotice('')}>
                ×
              </button>

            </div>

          )}


          {/* OVERVIEW */}

          {page === 'Overview' && (

            <>

              <section className="hero">

                <div className="hero-content">

                  <div className="eyebrow">
                    AI-POWERED HUMANITARIAN ASSISTANCE
                  </div>

                  <h1>
                    Stronger together.
                    <br />
                    <em>Safer tomorrow.</em>
                  </h1>

                  <p>
                    Connect people, information and community
                    support in one coordinated space.
                  </p>

                  <button
                    className="primary"
                    onClick={() => setPage('Emergency SOS')}
                  >
                    Open emergency center
                    <ArrowRight size={17} />
                  </button>

                </div>


                <div className="hero-orbit">

                  <div className="orbit o1" />
                  <div className="orbit o2" />

                  <div className="orbit-core">
                    <HeartHandshake size={48} />
                  </div>

                  <span className="orbit-tag t1">
                    COMMUNITY
                  </span>

                  <span className="orbit-tag t2">
                    RESILIENCE
                  </span>

                  <span className="orbit-tag t3">
                    SUPPORT
                  </span>

                </div>

              </section>


              <div className="stats">

                <Stat
                  icon={AlertTriangle}
                  label="My SOS requests"
                  value={sos.length}
                  hint="Your submitted reports"
                />

                <Stat
                  icon={Building2}
                  label="Verified services"
                  value={dir.length}
                  hint="Directory entries"
                />

                <Stat
                  icon={Users}
                  label="Your role"
                  value={user?.role}
                  hint="Access level"
                />

                <Stat
                  icon={Globe2}
                  label="Coverage"
                  value="Community"
                  hint="Prototype workspace"
                />

              </div>


              <div className="section-head">

                <div>
                  <div className="eyebrow">
                    YOUR WORKSPACE
                  </div>

                  <h3>Explore the platform</h3>
                </div>

              </div>


              <div className="feature-grid">

                <Feature
                  icon={AlertTriangle}
                  title="Emergency SOS"
                  desc="Submit a request and track its recorded status."
                  click={() => setPage('Emergency SOS')}
                />

                <Feature
                  icon={BrainCircuit}
                  title="AI Intelligence"
                  desc="Get general preparedness information."
                  click={() => setPage('AI Assistant')}
                />

                <Feature
                  icon={MapPin}
                  title="Community map"
                  desc="Explore clearly labelled demo markers."
                  click={() => setPage('Live Map')}
                />

                <Feature
                  icon={Building2}
                  title="Verified directory"
                  desc="View services verified by an administrator."
                  click={() => setPage('Hospitals & Shelters')}
                />

              </div>

            </>

          )}


          {/* EMERGENCY SOS */}

          {page === 'Emergency SOS' && (

            <div className="two-col">

              <div className="panel">

                <PanelTitle
                  icon={AlertTriangle}
                  title="Create an SOS request"
                  sub="This records a demo request; it does not dispatch help."
                />


                <form onSubmit={submitSOS}>

                  <label>
                    Emergency category

                    <select
                      value={form.category}
                      onChange={e =>
                        setForm({
                          ...form,
                          category: e.target.value
                        })
                      }
                    >

                      {[
                        'Medical',
                        'Fire',
                        'Flood',
                        'Earthquake',
                        'Missing person',
                        'Other'
                      ].map(item => (

                        <option key={item} value={item}>
                          {item}
                        </option>

                      ))}

                    </select>

                  </label>


                  <label>
                    What assistance is needed?

                    <textarea
                      required
                      minLength={5}
                      maxLength={1000}
                      value={form.description}
                      onChange={e =>
                        setForm({
                          ...form,
                          description: e.target.value
                        })
                      }
                      placeholder="Describe the situation..."
                    />

                  </label>


                  <label>
                    Location description

                    <input
                      value={form.location}
                      onChange={e =>
                        setForm({
                          ...form,
                          location: e.target.value
                        })
                      }
                      placeholder="Area or landmark"
                    />

                  </label>


                  <label className="check">

                    <input
                      type="checkbox"
                      checked={form.share_location}
                      onChange={e =>
                        setForm({
                          ...form,
                          share_location: e.target.checked
                        })
                      }
                    />

                    I consent to include location coordinates
                    if available.

                  </label>


                  <button
                    className="primary"
                    disabled={busy}
                  >
                    Submit demo SOS
                    <ArrowRight size={17} />
                  </button>


                  <p className="tiny warning-text">
                    For a real emergency in India, call 112.
                    Do not wait for this prototype.
                  </p>

                </form>

              </div>


              <div className="panel">

                <PanelTitle
                  icon={ClipboardList}
                  title="Request history"
                  sub="Your submitted demo requests"
                />


                {sos.length ? (

                  sos.map(item => (

                    <div
                      className="request"
                      key={item.id}
                    >

                      <div>

                        <b>
                          #{item.id} · {item.category}
                        </b>

                        <small>
                          {item.description}
                        </small>

                        <small>
                          {item.created_at
                            ? new Date(item.created_at).toLocaleString()
                            : ''}
                        </small>

                      </div>

                      <span className={`badge ${item.status}`}>
                        {String(item.status || '').replaceAll('_', ' ')}
                      </span>

                    </div>

                  ))

                ) : (

                  <Empty text="No SOS requests yet." />

                )}

              </div>

            </div>

          )}


          {/* AI ASSISTANT */}

          {page === 'AI Assistant' && (

            <div className="ai-layout">

              <div className="panel ai-panel">

                <div className="ai-symbol">
                  <BrainCircuit size={30} />
                </div>

                <div className="eyebrow">
                  LIFEBRIDGE INTELLIGENCE
                </div>

                <h2>Ask. Learn. Prepare.</h2>

                <p className="muted">
                  Ask for general preparedness guidance.
                  Always verify important information with
                  official local authorities.
                </p>


                <form onSubmit={askAI}>

                  <label>
                    Your question

                    <textarea
                      required
                      value={question}
                      onChange={e => setQuestion(e.target.value)}
                      placeholder="Ask about preparedness..."
                    />

                  </label>


                  <button
                    className="primary"
                    disabled={busy}
                  >
                    Generate guidance
                    <Send size={16} />
                  </button>

                </form>

              </div>


              <div className="panel answer-panel">

                <PanelTitle
                  icon={Activity}
                  title="Guidance response"
                  sub="A starting point for safer decisions"
                />


                {guide ? (

                  <>

                    <span className="badge reviewing">
                      {guide.mode === 'gemini'
                        ? 'GEMINI AI'
                        : 'DEMO MODE'}
                    </span>

                    <p className="answer">
                      {guide.answer}
                    </p>

                    <div className="notice">
                      {guide.label}
                    </div>

                  </>

                ) : (

                  <Empty text="Your response will appear here." />

                )}


                <p className="tiny warning-text">
                  For immediate danger, contact emergency services.
                  AI responses can be incomplete or wrong.
                </p>

              </div>

            </div>

          )}


          {/* LIVE MAP */}

          {page === 'Live Map' && (

            <div className="panel map-panel">

              <PanelTitle
                icon={MapPin}
                title="Community situation map"
                sub="OpenStreetMap base layer · Fictional demo markers"
              />


              <div className="map-wrap">

                <MapContainer
                  center={[29.22, 79.52]}
                  zoom={11}
                  scrollWheelZoom={true}
                  style={{
                    height: '100%',
                    width: '100%'
                  }}
                >

                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />


                  <Marker
                    position={[29.22, 79.52]}
                    icon={icon}
                  >

                    <Popup>
                      Demo marker — Haldwani area.
                      Not a real incident.
                    </Popup>

                  </Marker>


                  <Marker
                    position={[29.35, 79.55]}
                    icon={icon}
                  >

                    <Popup>
                      Fictional community support point.
                    </Popup>

                  </Marker>

                </MapContainer>

              </div>


              <div className="map-legend">

                <span>
                  <i /> Fictional demo marker
                </span>

                <small>
                  No live incident feed or verified rescue
                  locations are connected.
                </small>

              </div>

            </div>

          )}


          {/* VOLUNTEERS */}

          {page === 'Volunteers' && (

            <div className="panel">

              <PanelTitle
                icon={Users}
                title="Volunteer coordination"
                sub="Volunteer profiles and task dispatch are planned modules."
              />

              <Empty text="No volunteer records are published in this prototype. An administrator should verify volunteers before adding them." />

            </div>

          )}


          {/* HOSPITALS AND SHELTERS */}

          {page === 'Hospitals & Shelters' && (

            <div className="panel">

              <PanelTitle
                icon={Building2}
                title="Verified service directory"
                sub="Only entries explicitly marked verified by an administrator are shown."
              />


              {dir.filter(item => item.verified).length > 0 ? (

                dir
                  .filter(item => item.verified)
                  .map(item => (

                    <div
                      className="directory-row"
                      key={item.id || item.name}
                    >

                      <div className="directory-icon">
                        <Building2 />
                      </div>

                      <div>

                        <b>{item.name}</b>

                        <small>
                          {item.kind} · {item.address}
                        </small>

                        {item.phone && (
                          <small>{item.phone}</small>
                        )}

                      </div>

                      <span className="badge resolved">
                        <CheckCircle2 size={13} />
                        Verified
                      </span>

                    </div>

                  ))

              ) : (

                <Empty text="No verified hospitals or shelters have been added yet." />

              )}

            </div>

          )}


          {/* ADMIN CENTER */}

          {page === 'Admin Center' && user?.role === 'admin' ? (

            <div className="two-col">


              {/* SOS OPERATIONS */}

              <div className="panel">

                <PanelTitle
                  icon={ShieldCheck}
                  title="SOS operations"
                  sub="Review and update submitted demo requests"
                />


                {sos.length > 0 ? (

                  sos.map(item => (

                    <div
                      className="request admin-request"
                      key={item.id}
                    >

                      <div>

                        <b>
                          #{item.id} · {item.category}
                        </b>

                        <small>
                          {item.name} · {item.description}
                        </small>

                      </div>


                      <select
                        value={item.status}
                        onChange={e =>
                          changeStatus(
                            item.id,
                            e.target.value
                          )
                        }
                      >

                        {[
                          'received',
                          'reviewing',
                          'volunteer_assigned',
                          'resolved',
                          'closed'
                        ].map(status => (

                          <option
                            key={status}
                            value={status}
                          >
                            {status.replaceAll('_', ' ')}
                          </option>

                        ))}

                      </select>

                    </div>

                  ))

                ) : (

                  <Empty text="No requests recorded." />

                )}

              </div>


              {/* ADD DIRECTORY */}

              <div className="panel">

                <PanelTitle
                  icon={Plus}
                  title="Add directory entry"
                  sub="Only add details verified by your organization"
                />


                <form onSubmit={addDirectory}>


                  <label>
                    Facility name

                    <input
                      required
                      value={entry.name}
                      onChange={e =>
                        setEntry({
                          ...entry,
                          name: e.target.value
                        })
                      }
                    />

                  </label>


                  <label>
                    Type

                    <select
                      value={entry.kind}
                      onChange={e =>
                        setEntry({
                          ...entry,
                          kind: e.target.value
                        })
                      }
                    >

                      <option>Hospital</option>
                      <option>Shelter</option>
                      <option>Relief centre</option>
                      <option>Other</option>

                    </select>

                  </label>


                  <label>
                    Address

                    <input
                      required
                      value={entry.address}
                      onChange={e =>
                        setEntry({
                          ...entry,
                          address: e.target.value
                        })
                      }
                    />

                  </label>


                  <label>
                    Phone (optional)

                    <input
                      value={entry.phone}
                      onChange={e =>
                        setEntry({
                          ...entry,
                          phone: e.target.value
                        })
                      }
                    />

                  </label>


                  <label className="check">

                    <input
                      type="checkbox"
                      checked={entry.verified}
                      onChange={e =>
                        setEntry({
                          ...entry,
                          verified: e.target.checked
                        })
                      }
                    />

                    I have independently verified this entry.

                  </label>


                  <button className="primary">
                    Save directory entry
                  </button>


                </form>

              </div>

            </div>

          ) : null}


          <footer>

            LifeBridge AI · Hackathon prototype

            <span>
              Not an emergency service · Verify information
              with official authorities
            </span>

          </footer>


        </div>

      </main>

    </div>

  );

}


// STAT COMPONENT

function Stat({ icon: Icon, label, value, hint }) {

  return (

    <div className="stat">

      <div className="stat-icon">
        <Icon size={19} />
      </div>

      <div>

        <small>{label}</small>

        <b>{value}</b>

        <span>{hint}</span>

      </div>

    </div>

  );

}


// FEATURE COMPONENT

function Feature({ icon: Icon, title, desc, click }) {

  return (

    <button
      className="feature"
      onClick={click}
    >

      <div className="feature-icon">
        <Icon />
      </div>

      <b>{title}</b>

      <p>{desc}</p>

      <ArrowRight size={17} />

    </button>

  );

}


// PANEL TITLE

function PanelTitle({ icon: Icon, title, sub }) {

  return (

    <div className="panel-title">

      <div className="panel-title-icon">
        <Icon size={19} />
      </div>

      <div>

        <h3>{title}</h3>

        <p>{sub}</p>

      </div>

    </div>

  );

}


// EMPTY STATE

function Empty({ text }) {

  return (

    <div className="empty">

      <div className="empty-icon">
        <Globe2 />
      </div>

      {text}

    </div>

  );

}


// START APPLICATION

createRoot(
  document.getElementById('root')
).render(

  <React.StrictMode>
    <App />
  </React.StrictMode>

);