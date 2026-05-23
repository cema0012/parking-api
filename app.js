const express = require('express');
const app = express();
const PORT = 3000;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── In-memory Data Store ──────────────────────────────────────────────────────
let vehicles = [
  { id: 1, plate: 'ABC-123', type: 'car',        entryTime: new Date(Date.now() - 3600000).toISOString(), status: 'inside' },
  { id: 2, plate: 'XYZ-789', type: 'motorcycle', entryTime: new Date(Date.now() - 7200000).toISOString(), status: 'inside' },
  { id: 3, plate: 'DEF-456', type: 'truck',       entryTime: new Date(Date.now() - 1800000).toISOString(), status: 'outside' },
];
let nextId = 4;
const TOTAL_SPACES = 20;

// ── Helper ────────────────────────────────────────────────────────────────────
const occupiedCount = () => vehicles.filter(v => v.status === 'inside').length;
const availableCount = () => TOTAL_SPACES - occupiedCount();

// ══════════════════════════════════════════════════════════════════════════════
//  REST API ROUTES
// ══════════════════════════════════════════════════════════════════════════════

// GET  /vehicles         – list all vehicles
app.get('/vehicles', (req, res) => {
  res.json({ success: true, data: vehicles, total: vehicles.length });
});

// GET  /vehicles/:id     – get one vehicle
app.get('/vehicles/:id', (req, res) => {
  const v = vehicles.find(v => v.id === parseInt(req.params.id));
  if (!v) return res.status(404).json({ success: false, message: 'Vehicle not found' });
  res.json({ success: true, data: v });
});

// POST /vehicles         – register entry
app.post('/vehicles', (req, res) => {
  const { plate, type } = req.body;
  if (!plate || !type) return res.status(400).json({ success: false, message: 'plate and type are required' });
  if (availableCount() === 0) return res.status(409).json({ success: false, message: 'No available spaces' });
  const exists = vehicles.find(v => v.plate.toLowerCase() === plate.toLowerCase() && v.status === 'inside');
  if (exists) return res.status(409).json({ success: false, message: 'Vehicle already inside' });
  const vehicle = { id: nextId++, plate: plate.toUpperCase(), type, entryTime: new Date().toISOString(), status: 'inside' };
  vehicles.push(vehicle);
  res.status(201).json({ success: true, data: vehicle });
});

// PATCH /vehicles/:id/exit – register exit
app.patch('/vehicles/:id/exit', (req, res) => {
  const v = vehicles.find(v => v.id === parseInt(req.params.id));
  if (!v) return res.status(404).json({ success: false, message: 'Vehicle not found' });
  if (v.status === 'outside') return res.status(400).json({ success: false, message: 'Vehicle already outside' });
  v.status = 'outside';
  res.json({ success: true, data: v });
});

// PATCH /vehicles/:id/enter – re-enter
app.patch('/vehicles/:id/enter', (req, res) => {
  if (availableCount() === 0) return res.status(409).json({ success: false, message: 'No available spaces' });
  const v = vehicles.find(v => v.id === parseInt(req.params.id));
  if (!v) return res.status(404).json({ success: false, message: 'Vehicle not found' });
  v.status = 'inside';
  v.entryTime = new Date().toISOString();
  res.json({ success: true, data: v });
});

// DELETE /vehicles/:id   – remove vehicle record
app.delete('/vehicles/:id', (req, res) => {
  const idx = vehicles.findIndex(v => v.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ success: false, message: 'Vehicle not found' });
  const removed = vehicles.splice(idx, 1)[0];
  res.json({ success: true, data: removed });
});

// GET  /parking          – parking summary
app.get('/parking', (req, res) => {
  res.json({
    success: true,
    data: {
      totalSpaces: TOTAL_SPACES,
      occupied: occupiedCount(),
      available: availableCount(),
      occupancyRate: `${((occupiedCount() / TOTAL_SPACES) * 100).toFixed(1)}%`,
    },
  });
});

// ══════════════════════════════════════════════════════════════════════════════
//  FRONTEND – Single Page App served at /
// ══════════════════════════════════════════════════════════════════════════════
app.get('/', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>ParkSmart – Sistema de Parqueadero</title>
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,700;1,9..40,300&display=swap" rel="stylesheet"/>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css"/>
<style>
/* ── Reset & Variables ──────────────────────────────────────────────────── */
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
:root{
  --bg:        #0d0f14;
  --surface:   #161920;
  --card:      #1c2030;
  --border:    #252a3a;
  --accent:    #f5a623;
  --accent2:   #3b82f6;
  --danger:    #ef4444;
  --success:   #22c55e;
  --text:      #e8eaf0;
  --muted:     #6b7280;
  --radius:    14px;
  --shadow:    0 8px 32px rgba(0,0,0,.45);
  --font-head: 'Bebas Neue', sans-serif;
  --font-body: 'DM Sans', sans-serif;
}
html{scroll-behavior:smooth}
body{
  background:var(--bg);
  color:var(--text);
  font-family:var(--font-body);
  font-size:15px;
  line-height:1.6;
  min-height:100vh;
}

/* ── Noise texture overlay ───────────────────────────────────────────────── */
body::before{
  content:'';position:fixed;inset:0;
  background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.04'/%3E%3C/svg%3E");
  pointer-events:none;z-index:0;opacity:.4;
}

/* ── Navbar ─────────────────────────────────────────────────────────────── */
nav{
  position:sticky;top:0;z-index:100;
  background:rgba(13,15,20,.88);
  backdrop-filter:blur(18px);
  -webkit-backdrop-filter:blur(18px);
  border-bottom:1px solid var(--border);
  padding:0 2rem;
  display:flex;align-items:center;justify-content:space-between;
  height:64px;
}
.nav-brand{
  display:flex;align-items:center;gap:.75rem;
  font-family:var(--font-head);font-size:1.7rem;letter-spacing:2px;
  color:var(--accent);text-decoration:none;
}
.nav-brand i{font-size:1.4rem;}
.nav-links{display:flex;gap:1.5rem;align-items:center;}
.nav-links a{
  color:var(--muted);text-decoration:none;font-weight:500;font-size:.9rem;
  letter-spacing:.5px;transition:color .2s;padding:.3rem 0;
  border-bottom:2px solid transparent;
}
.nav-links a:hover,.nav-links a.active{color:var(--accent);border-color:var(--accent);}
.nav-badge{
  background:var(--accent);color:#000;font-size:.7rem;font-weight:700;
  padding:.15rem .5rem;border-radius:99px;margin-left:.3rem;
}

/* ── Layout ─────────────────────────────────────────────────────────────── */
main{max-width:1300px;margin:0 auto;padding:2.5rem 1.5rem 4rem;}

/* ── Hero ───────────────────────────────────────────────────────────────── */
.hero{
  position:relative;overflow:hidden;
  background:linear-gradient(135deg,#151a28 0%,#1a2035 60%,#0d1520 100%);
  border:1px solid var(--border);border-radius:var(--radius);
  padding:3rem 2.5rem;margin-bottom:2rem;
}
.hero::before{
  content:'P';font-family:var(--font-head);font-size:18rem;
  position:absolute;right:-1rem;top:-3rem;opacity:.04;line-height:1;
  color:var(--accent);pointer-events:none;
}
.hero-sub{color:var(--accent);font-size:.8rem;font-weight:700;letter-spacing:3px;text-transform:uppercase;margin-bottom:.5rem;}
.hero h1{font-family:var(--font-head);font-size:clamp(2.5rem,5vw,4rem);letter-spacing:3px;line-height:1.05;color:var(--text);}
.hero h1 span{color:var(--accent);}
.hero p{color:var(--muted);max-width:480px;margin-top:.75rem;font-size:.95rem;}
.hero-actions{display:flex;gap:1rem;margin-top:1.5rem;flex-wrap:wrap;}

/* ── Buttons ────────────────────────────────────────────────────────────── */
.btn{
  display:inline-flex;align-items:center;gap:.5rem;
  padding:.65rem 1.4rem;border-radius:8px;font-family:var(--font-body);
  font-weight:600;font-size:.875rem;letter-spacing:.3px;cursor:pointer;
  border:none;transition:all .2s;text-decoration:none;white-space:nowrap;
}
.btn:active{transform:scale(.97);}
.btn-primary{background:var(--accent);color:#000;}
.btn-primary:hover{background:#f7b94a;box-shadow:0 4px 20px rgba(245,166,35,.35);}
.btn-secondary{background:transparent;color:var(--text);border:1px solid var(--border);}
.btn-secondary:hover{background:var(--card);border-color:var(--accent2);}
.btn-danger{background:transparent;color:var(--danger);border:1px solid rgba(239,68,68,.3);}
.btn-danger:hover{background:rgba(239,68,68,.1);}
.btn-success{background:transparent;color:var(--success);border:1px solid rgba(34,197,94,.3);}
.btn-success:hover{background:rgba(34,197,94,.1);}
.btn-sm{padding:.4rem 1rem;font-size:.8rem;}
.btn-icon{padding:.5rem;border-radius:6px;width:36px;height:36px;justify-content:center;}

/* ── Stat Cards ─────────────────────────────────────────────────────────── */
.stats-grid{
  display:grid;
  grid-template-columns:repeat(auto-fit,minmax(180px,1fr));
  gap:1rem;margin-bottom:2rem;
}
.stat-card{
  background:var(--card);border:1px solid var(--border);border-radius:var(--radius);
  padding:1.5rem;position:relative;overflow:hidden;
  animation:fadeUp .5s ease both;
}
.stat-card::after{
  content:'';position:absolute;bottom:-20px;right:-20px;
  width:80px;height:80px;border-radius:50%;
  background:var(--stat-color,var(--accent));opacity:.08;
}
.stat-label{font-size:.75rem;font-weight:700;text-transform:uppercase;letter-spacing:2px;color:var(--muted);}
.stat-value{font-family:var(--font-head);font-size:3rem;line-height:1;color:var(--stat-color,var(--accent));margin:.25rem 0;}
.stat-sub{font-size:.78rem;color:var(--muted);}
.stat-icon{
  position:absolute;top:1.2rem;right:1.2rem;
  width:40px;height:40px;border-radius:10px;
  background:rgba(255,255,255,.04);display:flex;align-items:center;justify-content:center;
  color:var(--stat-color,var(--accent));font-size:1.1rem;
}
/* progress bar */
.stat-bar{margin-top:.75rem;height:4px;background:var(--border);border-radius:99px;overflow:hidden;}
.stat-bar-fill{height:100%;background:var(--stat-color,var(--accent));border-radius:99px;transition:width .6s ease;}

/* ── Section Headers ────────────────────────────────────────────────────── */
.section-header{
  display:flex;align-items:center;justify-content:space-between;
  margin-bottom:1.25rem;
}
.section-title{
  font-family:var(--font-head);font-size:1.6rem;letter-spacing:2px;
  display:flex;align-items:center;gap:.6rem;
}
.section-title i{color:var(--accent);font-size:1.1rem;}

/* ── Two column layout ──────────────────────────────────────────────────── */
.two-col{display:grid;grid-template-columns:1fr 1fr;gap:1.5rem;margin-bottom:2rem;}
@media(max-width:768px){.two-col{grid-template-columns:1fr;}}

/* ── Cards ──────────────────────────────────────────────────────────────── */
.card{
  background:var(--card);border:1px solid var(--border);border-radius:var(--radius);
  padding:1.75rem;box-shadow:var(--shadow);
}
.card-title{
  font-family:var(--font-head);font-size:1.3rem;letter-spacing:1.5px;
  margin-bottom:1.25rem;display:flex;align-items:center;gap:.6rem;
}
.card-title i{color:var(--accent);}

/* ── Forms ──────────────────────────────────────────────────────────────── */
.form-group{margin-bottom:1rem;}
.form-label{
  display:block;font-size:.8rem;font-weight:700;text-transform:uppercase;
  letter-spacing:1px;color:var(--muted);margin-bottom:.5rem;
}
.form-control{
  width:100%;background:var(--surface);border:1px solid var(--border);
  border-radius:8px;padding:.7rem 1rem;color:var(--text);font-family:var(--font-body);
  font-size:.9rem;outline:none;transition:border-color .2s,box-shadow .2s;
}
.form-control:focus{border-color:var(--accent);box-shadow:0 0 0 3px rgba(245,166,35,.12);}
.form-control::placeholder{color:var(--muted);}
select.form-control option{background:var(--surface);}

/* ── Vehicle Table ──────────────────────────────────────────────────────── */
.table-wrap{overflow-x:auto;border-radius:var(--radius);border:1px solid var(--border);}
table{width:100%;border-collapse:collapse;}
thead tr{background:var(--surface);}
th{
  padding:.9rem 1.1rem;font-size:.73rem;font-weight:700;text-transform:uppercase;
  letter-spacing:1.5px;color:var(--muted);text-align:left;border-bottom:1px solid var(--border);
  white-space:nowrap;
}
td{padding:.85rem 1.1rem;border-bottom:1px solid rgba(37,42,58,.6);vertical-align:middle;font-size:.88rem;}
tbody tr{transition:background .15s;}
tbody tr:hover{background:rgba(255,255,255,.02);}
tbody tr:last-child td{border-bottom:none;}
.table-empty{text-align:center;padding:3rem;color:var(--muted);}
.table-empty i{font-size:2.5rem;display:block;margin-bottom:.75rem;opacity:.3;}

/* ── Badges ─────────────────────────────────────────────────────────────── */
.badge{
  display:inline-flex;align-items:center;gap:.35rem;
  padding:.25rem .75rem;border-radius:99px;font-size:.73rem;font-weight:700;
  text-transform:uppercase;letter-spacing:.8px;white-space:nowrap;
}
.badge-inside{background:rgba(34,197,94,.12);color:var(--success);border:1px solid rgba(34,197,94,.25);}
.badge-outside{background:rgba(107,114,128,.1);color:var(--muted);border:1px solid var(--border);}
.badge-car{background:rgba(59,130,246,.1);color:var(--accent2);border:1px solid rgba(59,130,246,.2);}
.badge-motorcycle{background:rgba(245,166,35,.1);color:var(--accent);border:1px solid rgba(245,166,35,.2);}
.badge-truck{background:rgba(239,68,68,.1);color:var(--danger);border:1px solid rgba(239,68,68,.2);}
.badge-van{background:rgba(168,85,247,.1);color:#c084fc;border:1px solid rgba(168,85,247,.2);}
.badge-bus{background:rgba(20,184,166,.1);color:#2dd4bf;border:1px solid rgba(20,184,166,.2);}

/* ── Toast ──────────────────────────────────────────────────────────────── */
#toast-container{position:fixed;bottom:2rem;right:2rem;z-index:999;display:flex;flex-direction:column;gap:.75rem;}
.toast{
  background:var(--card);border:1px solid var(--border);border-radius:10px;
  padding:.85rem 1.25rem;display:flex;align-items:center;gap:.75rem;
  box-shadow:0 8px 32px rgba(0,0,0,.5);
  animation:slideIn .3s ease;font-size:.88rem;min-width:260px;max-width:360px;
}
.toast-success{border-left:3px solid var(--success);}
.toast-error{border-left:3px solid var(--danger);}
.toast-icon{font-size:1.1rem;}
.toast-success .toast-icon{color:var(--success);}
.toast-error .toast-icon{color:var(--danger);}
.toast-close{margin-left:auto;background:none;border:none;color:var(--muted);cursor:pointer;padding:.2rem;font-size:1rem;}

/* ── Loader ─────────────────────────────────────────────────────────────── */
.spinner{
  width:18px;height:18px;border:2px solid rgba(255,255,255,.2);
  border-top-color:var(--accent);border-radius:50%;animation:spin .7s linear infinite;
}

/* ── Modal ──────────────────────────────────────────────────────────────── */
.modal-overlay{
  position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:200;
  display:flex;align-items:center;justify-content:center;padding:1rem;
  opacity:0;pointer-events:none;transition:opacity .25s;
}
.modal-overlay.open{opacity:1;pointer-events:all;}
.modal{
  background:var(--card);border:1px solid var(--border);border-radius:var(--radius);
  padding:2rem;width:100%;max-width:440px;
  transform:translateY(20px);transition:transform .25s;box-shadow:var(--shadow);
}
.modal-overlay.open .modal{transform:translateY(0);}
.modal-title{font-family:var(--font-head);font-size:1.4rem;letter-spacing:2px;margin-bottom:1.25rem;display:flex;align-items:center;gap:.6rem;}
.modal-title i{color:var(--danger);}
.modal-actions{display:flex;justify-content:flex-end;gap:.75rem;margin-top:1.5rem;}

/* ── Plate display ──────────────────────────────────────────────────────── */
.plate{
  font-family:'Courier New',monospace;font-weight:700;font-size:.95rem;
  background:var(--surface);border:1px solid var(--border);
  padding:.2rem .6rem;border-radius:4px;letter-spacing:2px;
}

/* ── Occupancy Ring ─────────────────────────────────────────────────────── */
.occ-ring-wrap{display:flex;align-items:center;gap:1.5rem;flex-wrap:wrap;}
.occ-ring{position:relative;width:110px;height:110px;flex-shrink:0;}
.occ-ring svg{transform:rotate(-90deg);}
.occ-ring circle{fill:none;stroke-width:9;stroke-linecap:round;}
.occ-bg{stroke:var(--border);}
.occ-fill{stroke:var(--accent);stroke-dasharray:283;stroke-dashoffset:283;transition:stroke-dashoffset .8s ease;}
.occ-label{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;}
.occ-pct{font-family:var(--font-head);font-size:1.5rem;color:var(--accent);}
.occ-sub{font-size:.6rem;color:var(--muted);text-transform:uppercase;letter-spacing:1px;}

/* ── Animations ─────────────────────────────────────────────────────────── */
@keyframes fadeUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
@keyframes slideIn{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:translateX(0)}}
@keyframes spin{to{transform:rotate(360deg)}}
.fade-in{animation:fadeUp .4s ease both;}

/* ── Responsive ─────────────────────────────────────────────────────────── */
@media(max-width:600px){
  nav{padding:0 1rem;}
  .nav-links a span{display:none;}
  main{padding:1.5rem 1rem 3rem;}
  .hero{padding:2rem 1.25rem;}
  .hero h1{font-size:2.2rem;}
  .hero::before{display:none;}
}

/* ── Scrollbar ──────────────────────────────────────────────────────────── */
::-webkit-scrollbar{width:6px;height:6px;}
::-webkit-scrollbar-track{background:var(--bg);}
::-webkit-scrollbar-thumb{background:var(--border);border-radius:99px;}
::-webkit-scrollbar-thumb:hover{background:var(--accent);}

/* ── filter pill ───────────────────────────────────────────────────────── */
.filter-pills{display:flex;gap:.5rem;flex-wrap:wrap;}
.pill{
  padding:.35rem .9rem;border-radius:99px;font-size:.78rem;font-weight:600;
  cursor:pointer;border:1px solid var(--border);color:var(--muted);background:transparent;
  transition:all .2s;
}
.pill:hover,.pill.active{background:var(--accent);color:#000;border-color:var(--accent);}
</style>
</head>
<body>

<!-- ── Navbar ─────────────────────────────────────────────────────────────── -->
<nav>
  <a class="nav-brand" href="#"><i class="fa-solid fa-square-parking"></i> PARK<span style="color:var(--text)">SMART</span></a>
  <div class="nav-links">
    <a href="#dashboard" class="active"><i class="fa-solid fa-gauge-high"></i> <span>Dashboard</span></a>
    <a href="#registro"><i class="fa-solid fa-car-side"></i> <span>Registro</span></a>
    <a href="#vehiculos"><i class="fa-solid fa-list"></i> <span>Vehículos</span></a>
    <a href="#api-info"><i class="fa-solid fa-code"></i> <span>API</span></a>
  </div>
</nav>

<!-- ── Main ───────────────────────────────────────────────────────────────── -->
<main>

  <!-- Hero -->
  <section class="hero" id="dashboard">
    <div class="hero-sub">Sistema de Gestión</div>
    <h1>PARQUEADERO<br><span>INTELIGENTE</span></h1>
    <p>Administra entradas, salidas y disponibilidad de espacios en tiempo real.</p>
    <div class="hero-actions">
      <button class="btn btn-primary" onclick="scrollTo('#registro')"><i class="fa-solid fa-plus"></i> Registrar Entrada</button>
      <button class="btn btn-secondary" onclick="loadVehicles()"><i class="fa-solid fa-rotate"></i> Actualizar</button>
    </div>
  </section>

  <!-- Stats -->
  <div class="stats-grid" id="stats-grid">
    <div class="stat-card" style="--stat-color:var(--accent);animation-delay:.05s">
      <div class="stat-icon"><i class="fa-solid fa-warehouse"></i></div>
      <div class="stat-label">Total Espacios</div>
      <div class="stat-value" id="stat-total">20</div>
      <div class="stat-sub">capacidad máxima</div>
    </div>
    <div class="stat-card" style="--stat-color:var(--success);animation-delay:.1s">
      <div class="stat-icon"><i class="fa-solid fa-circle-check"></i></div>
      <div class="stat-label">Disponibles</div>
      <div class="stat-value" id="stat-avail">—</div>
      <div class="stat-sub">espacios libres</div>
      <div class="stat-bar"><div class="stat-bar-fill" id="bar-avail" style="width:0%"></div></div>
    </div>
    <div class="stat-card" style="--stat-color:var(--danger);animation-delay:.15s">
      <div class="stat-icon"><i class="fa-solid fa-car"></i></div>
      <div class="stat-label">Ocupados</div>
      <div class="stat-value" id="stat-occ">—</div>
      <div class="stat-sub">vehículos dentro</div>
      <div class="stat-bar"><div class="stat-bar-fill" id="bar-occ" style="width:0%;background:var(--danger)"></div></div>
    </div>
    <div class="stat-card" style="--stat-color:var(--accent2);animation-delay:.2s">
      <div class="stat-icon"><i class="fa-solid fa-database"></i></div>
      <div class="stat-label">Registrados</div>
      <div class="stat-value" id="stat-total-v">—</div>
      <div class="stat-sub">vehículos en sistema</div>
    </div>
  </div>

  <!-- Forms + Ring -->
  <div class="two-col" id="registro">

    <!-- Entry form -->
    <div class="card fade-in">
      <div class="card-title"><i class="fa-solid fa-arrow-right-to-bracket"></i> Registrar Entrada</div>
      <div class="form-group">
        <label class="form-label">Placa del Vehículo</label>
        <input id="in-plate" class="form-control" placeholder="ABC-123" maxlength="10"/>
      </div>
      <div class="form-group">
        <label class="form-label">Tipo de Vehículo</label>
        <select id="in-type" class="form-control">
          <option value="">Seleccionar tipo…</option>
          <option value="car">🚗 Automóvil</option>
          <option value="motorcycle">🏍️ Motocicleta</option>
          <option value="truck">🚚 Camión</option>
          <option value="van">🚐 Van / Camioneta</option>
          <option value="bus">🚌 Bus</option>
        </select>
      </div>
      <button class="btn btn-primary" style="width:100%" onclick="registerEntry()">
        <i class="fa-solid fa-plus"></i> Registrar Entrada
      </button>
    </div>

    <!-- Exit form + occupancy ring -->
    <div style="display:flex;flex-direction:column;gap:1rem;">
      <div class="card fade-in">
        <div class="card-title"><i class="fa-solid fa-arrow-right-from-bracket"></i> Registrar Salida</div>
        <div class="form-group">
          <label class="form-label">Placa del Vehículo</label>
          <input id="out-plate" class="form-control" placeholder="ABC-123" maxlength="10"/>
        </div>
        <button class="btn btn-secondary" style="width:100%" onclick="registerExitByPlate()">
          <i class="fa-solid fa-right-from-bracket"></i> Registrar Salida
        </button>
      </div>

      <div class="card fade-in" style="flex:1">
        <div class="card-title"><i class="fa-solid fa-chart-pie"></i> Ocupación</div>
        <div class="occ-ring-wrap">
          <div class="occ-ring">
            <svg width="110" height="110" viewBox="0 0 110 110">
              <circle class="occ-bg" cx="55" cy="55" r="45"/>
              <circle class="occ-fill" id="occ-circle" cx="55" cy="55" r="45"/>
            </svg>
            <div class="occ-label">
              <span class="occ-pct" id="occ-pct">0%</span>
              <span class="occ-sub">ocupado</span>
            </div>
          </div>
          <div>
            <div style="margin-bottom:.4rem"><span style="color:var(--success)">●</span> <span id="avail-label">— libres</span></div>
            <div style="margin-bottom:.4rem"><span style="color:var(--danger)">●</span> <span id="occ-label">— ocupados</span></div>
            <div style="color:var(--muted);font-size:.8rem;margin-top:.5rem">Cap. total: 20 espacios</div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Vehicle list -->
  <section id="vehiculos">
    <div class="section-header">
      <div class="section-title"><i class="fa-solid fa-list-check"></i> Vehículos Registrados</div>
      <div style="display:flex;gap:.75rem;align-items:center;flex-wrap:wrap;">
        <div class="filter-pills">
          <button class="pill active" onclick="setFilter('all',this)">Todos</button>
          <button class="pill" onclick="setFilter('inside',this)">Dentro</button>
          <button class="pill" onclick="setFilter('outside',this)">Fuera</button>
        </div>
        <button class="btn btn-secondary btn-sm" onclick="loadVehicles()"><i class="fa-solid fa-rotate"></i> Refresh</button>
      </div>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Placa</th>
            <th>Tipo</th>
            <th>Hora Entrada</th>
            <th>Tiempo</th>
            <th>Estado</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody id="vehicles-tbody">
          <tr><td colspan="7" class="table-empty"><i class="fa-solid fa-circle-notch fa-spin"></i><br>Cargando…</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <!-- API Info -->
  <section id="api-info" style="margin-top:2.5rem;">
    <div class="section-header">
      <div class="section-title"><i class="fa-solid fa-code"></i> Endpoints API REST</div>
    </div>
    <div class="card">
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:1rem;">
        <div class="api-endpoint" data-method="GET"    data-path="/vehicles"           data-desc="Listar todos los vehículos"></div>
        <div class="api-endpoint" data-method="GET"    data-path="/vehicles/:id"       data-desc="Obtener un vehículo por ID"></div>
        <div class="api-endpoint" data-method="POST"   data-path="/vehicles"           data-desc="Registrar entrada de vehículo"></div>
        <div class="api-endpoint" data-method="PATCH"  data-path="/vehicles/:id/exit"  data-desc="Registrar salida del vehículo"></div>
        <div class="api-endpoint" data-method="PATCH"  data-path="/vehicles/:id/enter" data-desc="Re-ingresar vehículo al parqueadero"></div>
        <div class="api-endpoint" data-method="DELETE" data-path="/vehicles/:id"       data-desc="Eliminar registro permanentemente"></div>
        <div class="api-endpoint" data-method="GET"    data-path="/parking"            data-desc="Resumen general del parqueadero"></div>
      </div>
    </div>
  </section>

</main>

<!-- ── Delete Confirm Modal ────────────────────────────────────────────────── -->
<div class="modal-overlay" id="delete-modal">
  <div class="modal">
    <div class="modal-title"><i class="fa-solid fa-triangle-exclamation"></i> Confirmar Eliminación</div>
    <p style="color:var(--muted);font-size:.9rem">¿Estás seguro de que deseas eliminar el registro del vehículo <strong id="delete-plate" style="color:var(--text)"></strong>? Esta acción no se puede deshacer.</p>
    <div class="modal-actions">
      <button class="btn btn-secondary" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-danger" id="confirm-delete-btn" onclick="confirmDelete()"><i class="fa-solid fa-trash"></i> Eliminar</button>
    </div>
  </div>
</div>

<!-- ── Toast Container ─────────────────────────────────────────────────────── -->
<div id="toast-container"></div>

<script>
// ── State ─────────────────────────────────────────────────────────────────────
let allVehicles = [];
let currentFilter = 'all';
let deleteTargetId = null;

// ── API calls ─────────────────────────────────────────────────────────────────
async function api(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
}

// ── Load & Render ─────────────────────────────────────────────────────────────
async function loadVehicles() {
  try {
    const [vData, pData] = await Promise.all([api('GET', '/vehicles'), api('GET', '/parking')]);
    allVehicles = vData.data;
    updateStats(pData.data, vData.total);
    renderTable();
  } catch(e) {
    toast('Error al cargar datos', 'error');
  }
}

function updateStats({ totalSpaces, occupied, available, occupancyRate }, totalVehicles) {
  document.getElementById('stat-total').textContent = totalSpaces;
  document.getElementById('stat-avail').textContent = available;
  document.getElementById('stat-occ').textContent   = occupied;
  document.getElementById('stat-total-v').textContent = totalVehicles;

  const occPct = (occupied / totalSpaces) * 100;
  const availPct = (available / totalSpaces) * 100;
  document.getElementById('bar-avail').style.width = availPct + '%';
  document.getElementById('bar-occ').style.width   = occPct  + '%';

  // Ring
  const circ = 2 * Math.PI * 45;
  const offset = circ - (occPct / 100) * circ;
  document.getElementById('occ-circle').style.strokeDashoffset = offset;
  document.getElementById('occ-pct').textContent = occupancyRate;
  document.getElementById('avail-label').textContent = available + ' espacios libres';
  document.getElementById('occ-label').textContent   = occupied + ' espacios ocupados';
}

function renderTable() {
  const tbody = document.getElementById('vehicles-tbody');
  const filtered = currentFilter === 'all' ? allVehicles : allVehicles.filter(v => v.status === currentFilter);

  if (!filtered.length) {
    tbody.innerHTML = \`<tr><td colspan="7" class="table-empty"><i class="fa-solid fa-car-burst"></i><br>No hay vehículos para mostrar</td></tr>\`;
    return;
  }

  tbody.innerHTML = filtered.map((v, i) => {
    const entry = new Date(v.entryTime);
    const elapsed = msToTime(Date.now() - entry.getTime());
    return \`
    <tr class="fade-in">
      <td style="color:var(--muted);font-size:.8rem">\${v.id}</td>
      <td><span class="plate">\${v.plate}</span></td>
      <td>\${typeBadge(v.type)}</td>
      <td style="font-size:.82rem;color:var(--muted)">\${entry.toLocaleDateString('es-CO')} \${entry.toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'})}</td>
      <td style="font-family:monospace;font-size:.82rem">\${v.status==='inside'?elapsed:'—'}</td>
      <td>\${statusBadge(v.status)}</td>
      <td>
        <div style="display:flex;gap:.4rem;flex-wrap:wrap;">
          \${v.status==='inside'
            ? \`<button class="btn btn-secondary btn-sm" onclick="toggleStatus(\${v.id},'exit')"><i class="fa-solid fa-right-from-bracket"></i> Salida</button>\`
            : \`<button class="btn btn-success btn-sm" onclick="toggleStatus(\${v.id},'enter')"><i class="fa-solid fa-right-to-bracket"></i> Entrada</button>\`}
          <button class="btn btn-danger btn-icon btn-sm" onclick="openDeleteModal(\${v.id},'\${v.plate}')"><i class="fa-solid fa-trash"></i></button>
        </div>
      </td>
    </tr>\`;
  }).join('');
}

function typeBadge(type) {
  const map = { car:'🚗 Auto', motorcycle:'🏍️ Moto', truck:'🚚 Camión', van:'🚐 Van', bus:'🚌 Bus' };
  return \`<span class="badge badge-\${type}">\${map[type]||type}</span>\`;
}
function statusBadge(s) {
  return s==='inside'
    ? '<span class="badge badge-inside"><i class="fa-solid fa-circle-dot"></i> Dentro</span>'
    : '<span class="badge badge-outside"><i class="fa-regular fa-circle"></i> Fuera</span>';
}
function msToTime(ms) {
  if (ms < 0) return '0m';
  const h = Math.floor(ms/3600000);
  const m = Math.floor((ms%3600000)/60000);
  return h>0 ? \`\${h}h \${m}m\` : \`\${m}m\`;
}

// ── Register entry ────────────────────────────────────────────────────────────
async function registerEntry() {
  const plate = document.getElementById('in-plate').value.trim().toUpperCase();
  const type  = document.getElementById('in-type').value;
  if (!plate || !type) { toast('Completa todos los campos', 'error'); return; }

  const data = await api('POST', '/vehicles', { plate, type });
  if (data.success) {
    toast(\`✓ Entrada registrada: \${plate}\`, 'success');
    document.getElementById('in-plate').value = '';
    document.getElementById('in-type').value  = '';
    loadVehicles();
  } else {
    toast(data.message, 'error');
  }
}

// ── Register exit by plate ────────────────────────────────────────────────────
async function registerExitByPlate() {
  const plate = document.getElementById('out-plate').value.trim().toUpperCase();
  if (!plate) { toast('Ingresa una placa', 'error'); return; }

  const v = allVehicles.find(v => v.plate === plate && v.status === 'inside');
  if (!v) { toast('Vehículo no encontrado o ya está fuera', 'error'); return; }

  const data = await api('PATCH', \`/vehicles/\${v.id}/exit\`);
  if (data.success) {
    toast(\`✓ Salida registrada: \${plate}\`, 'success');
    document.getElementById('out-plate').value = '';
    loadVehicles();
  } else {
    toast(data.message, 'error');
  }
}

// ── Toggle status ─────────────────────────────────────────────────────────────
async function toggleStatus(id, action) {
  const data = await api('PATCH', \`/vehicles/\${id}/\${action}\`);
  if (data.success) {
    toast(\`✓ Estado actualizado: \${data.data.plate}\`, 'success');
    loadVehicles();
  } else {
    toast(data.message, 'error');
  }
}

// ── Delete ────────────────────────────────────────────────────────────────────
function openDeleteModal(id, plate) {
  deleteTargetId = id;
  document.getElementById('delete-plate').textContent = plate;
  document.getElementById('delete-modal').classList.add('open');
}
function closeModal() {
  document.getElementById('delete-modal').classList.remove('open');
  deleteTargetId = null;
}
async function confirmDelete() {
  if (!deleteTargetId) return;
  const data = await api('DELETE', \`/vehicles/\${deleteTargetId}\`);
  if (data.success) {
    toast(\`Registro eliminado\`, 'success');
    closeModal();
    loadVehicles();
  } else {
    toast(data.message, 'error');
  }
}
document.getElementById('delete-modal').addEventListener('click', e => { if (e.target===e.currentTarget) closeModal(); });

// ── Filter ────────────────────────────────────────────────────────────────────
function setFilter(f, el) {
  currentFilter = f;
  document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
  el.classList.add('active');
  renderTable();
}

// ── Toast ─────────────────────────────────────────────────────────────────────
function toast(msg, type='success') {
  const icon = type==='success' ? 'fa-circle-check' : 'fa-circle-xmark';
  const el = document.createElement('div');
  el.className = \`toast toast-\${type}\`;
  el.innerHTML = \`<i class="fa-solid \${icon} toast-icon"></i><span>\${msg}</span><button class="toast-close" onclick="this.parentElement.remove()">✕</button>\`;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

// ── Smooth scroll ─────────────────────────────────────────────────────────────
function scrollTo(selector) { document.querySelector(selector)?.scrollIntoView({behavior:'smooth'}); }

// ── Enter key helpers ─────────────────────────────────────────────────────────
document.getElementById('in-plate').addEventListener('keydown', e => e.key==='Enter' && registerEntry());
document.getElementById('out-plate').addEventListener('keydown', e => e.key==='Enter' && registerExitByPlate());

// ── Live clock refresh every 30s ──────────────────────────────────────────────
setInterval(renderTable, 30000);

// ── Render API endpoint cards ─────────────────────────────────────────────────
function renderApiCards() {
  const colors = { GET:'#22c55e', POST:'#3b82f6', PATCH:'#f5a623', DELETE:'#ef4444' };
  document.querySelectorAll('.api-endpoint').forEach(el => {
    const m = el.dataset.method, p = el.dataset.path, d = el.dataset.desc;
    const c = colors[m] || '#888';
    el.style.cssText = 'background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:.85rem 1rem;display:flex;gap:.75rem;align-items:flex-start;';
    el.innerHTML =
      '<span style="background:' + c + '20;color:' + c + ';border:1px solid ' + c + '40;padding:.15rem .55rem;border-radius:4px;font-size:.7rem;font-weight:700;font-family:monospace;flex-shrink:0">' + m + '</span>' +
      '<div><div style="font-family:monospace;font-size:.82rem;color:var(--text)">' + p + '</div><div style="font-size:.75rem;color:var(--muted);margin-top:.15rem">' + d + '</div></div>';
  });
}

// ── Init ──────────────────────────────────────────────────────────────────────
renderApiCards();
loadVehicles();
</script>
</body>
</html>`);
});

// ── Start Server ──────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log('\n╔══════════════════════════════════════════════╗');
  console.log('║      PARKSMART – Sistema Parqueadero         ║');
  console.log('╠══════════════════════════════════════════════╣');
  console.log('║  http://localhost:' + PORT + '                       ║');
  console.log('║                                              ║');
  console.log('║  API: GET /vehicles  POST /vehicles          ║');
  console.log('║       PATCH /vehicles/:id/exit|enter         ║');
  console.log('║       DELETE /vehicles/:id                   ║');
  console.log('║       GET /parking                           ║');
  console.log('╚══════════════════════════════════════════════╝\n');
});