// --- ESTADO GLOBAL DE LA APLICACIÓN ---
const OFFICIAL_APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwJpBkulzQBZotwt3GmKIYe7zi95sCzjSdWikkho4gVdo5cePupMWiKtlPg2xjBomSO/exec";

const isLocalhost = window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1" ||
  window.location.hostname === "::1" ||
  window.location.hostname === "" ||
  window.location.protocol === "file:";

// --- POLÍTICA DE ACCESO INSTITUCIONAL (SOLO IFRAME SHAREPOINT O LOCALHOST) ---
(function enforceSharePointIframePolicy() {
  if (isLocalhost) return;

  const DOMINIO_PERMITIDO = "unionsaludvida.sharepoint.com";
  let enIframe = false;
  try {
    enIframe = window.self !== window.top;
  } catch (e) {
    enIframe = true;
  }

  const ancestorOrigin = (window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0)
    ? window.location.ancestorOrigins[0]
    : "";
  const referrer = document.referrer || "";

  const origenSharePoint =
    ancestorOrigin.includes(DOMINIO_PERMITIDO) ||
    referrer.includes(DOMINIO_PERMITIDO) ||
    sessionStorage.getItem("sp_iframe_autorizado") === "ok";

  if (!window.__ACCESO_BLOQUEADO_SP__ && enIframe && origenSharePoint) {
    sessionStorage.setItem("sp_iframe_autorizado", "ok");
    return;
  }

  window.__ACCESO_BLOQUEADO_SP__ = true;

  if (!document.getElementById("sp-guard-style")) {
    const styleBlock = document.createElement("style");
    styleBlock.id = "sp-guard-style";
    styleBlock.innerHTML =
      "html, body { margin:0 !important; padding:0 !important; height:100vh !important; overflow:hidden !important; background:#f1f5f9 !important; }" +
      "body > *:not(#sp-access-denied-root) { display:none !important; }";
    document.head.appendChild(styleBlock);
  }

  const renderBlockedScreen = () => {
    if (!document.body) return;
    document.title = "Acceso Restringido";
    document.body.innerHTML = `
      <div id="sp-access-denied-root" style="height:100vh;width:100vw;display:flex;align-items:center;justify-content:center;background:#f1f5f9;font-family:'Segoe UI',system-ui,sans-serif;color:#1e293b;">
        <div style="background:#ffffff;padding:36px 32px;border-radius:14px;box-shadow:0 10px 25px rgba(15,23,42,0.08);max-width:440px;width:90%;text-align:center;border-top:5px solid #dc2626;">
          <div style="width:56px;height:56px;margin:0 auto 16px;border-radius:50%;background:#fee2e2;color:#dc2626;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:bold;">!</div>
          <h2 style="margin:0 0 10px;font-size:20px;color:#0f172a;">Acceso Denegado</h2>
          <p style="margin:0;font-size:14px;line-height:1.55;color:#475569;">Este aplicativo solo puede visualizarse incrustado desde la plataforma institucional de <strong>Unión para la Salud y la Vida (SharePoint)</strong>.</p>
        </div>
      </div>
    `;
  };

  if (document.body) {
    renderBlockedScreen();
  } else {
    document.addEventListener("DOMContentLoaded", renderBlockedScreen);
  }

  throw new Error("Acceso bloqueado: Este aplicativo solo puede abrirse dentro del iframe institucional de SharePoint.");
})();

if (!isLocalhost) {
  document.addEventListener("DOMContentLoaded", () => {
    const btnSync = document.getElementById("btnManualSync");
    if (btnSync) btnSync.style.display = "none";
    const btnCfg = document.getElementById("btnConfig");
    if (btnCfg) btnCfg.style.display = "none";
  });
}

// --- CONTROL DE VERSIÓN Y FORZADO DE ACTUALIZACIÓN ---
const APP_SEMVER = "1.02.047";
const APP_CURRENT_VERSION = "20261209_V01_1.02.047";
const SYSTEM_VERSION = APP_CURRENT_VERSION;

if (typeof Chart !== "undefined") {
  Chart.defaults.animation = false;
  Chart.defaults.resizeDelay = 200;
  Chart.defaults.maintainAspectRatio = false;
  Chart.defaults.responsive = true;
}

const ESTADOS_PHC_OFICIALES = [
  "En progreso",
  "Finalizada",
  "Inasistencia",
  "Pendiente",
  "Novedad",
  "Error de dato"
];

const NOTAS_POR_ESTADO_PHC = {
  "En progreso": [
    "Historia en progreso"
  ],
  "Finalizada": [
    "Historia ya cerrada en PHC",
    "Paciente atendido con otro código o por otro profesional"
  ],
  "Inasistencia": [
    "Paciente con marcación de inasistencia"
  ],
  "Pendiente": [
    "Paciente atendido pero historia no iniciada",
    "Historia pendiente por caída del sistema",
    "Paciente confirmado sin evidencia de historia ni notas aclaratorias"
  ],
  "Novedad": [
    "Novedad médica (incapacidad, calamidad, etc)",
    "Paciente reagendado"
  ],
  "Error de dato": [
    "Tipo de servicio siempre aparece como pendiente",
    "No se permite registrar el servicio por medio de PHC",
    "Otros tipos de errores (describir en observaciones el error)"
  ]
};

function onModalEstadoPHCChange(preselectedNota = "") {
  const selectPHC = document.getElementById("modalEstadoPHC");
  const selectNota = document.getElementById("modalNotaAclaratoria") || document.getElementById("modalEstado");
  if (!selectNota) return;

  const estado = selectPHC ? selectPHC.value.trim() : "";
  selectNota.innerHTML = "";

  if (!estado || !NOTAS_POR_ESTADO_PHC[estado]) {
    const defOpt = document.createElement("option");
    defOpt.value = "";
    defOpt.textContent = "-- Primero seleccione un Estado --";
    defOpt.selected = true;
    selectNota.appendChild(defOpt);
    selectNota.value = "";
    return;
  }

  const notas = NOTAS_POR_ESTADO_PHC[estado] || [];

  if (notas.length === 1) {
    const opt = document.createElement("option");
    opt.value = notas[0];
    opt.textContent = notas[0];
    opt.selected = true;
    selectNota.appendChild(opt);
    selectNota.value = notas[0];
  } else {
    const placeholderOpt = document.createElement("option");
    placeholderOpt.value = "";
    placeholderOpt.textContent = "-- Seleccione una Nota aclaratoria --";
    selectNota.appendChild(placeholderOpt);

    notas.forEach(n => {
      const opt = document.createElement("option");
      opt.value = n;
      opt.textContent = n;
      selectNota.appendChild(opt);
    });

    if (preselectedNota && notas.includes(preselectedNota)) {
      selectNota.value = preselectedNota;
    } else {
      placeholderOpt.selected = true;
      selectNota.value = "";
    }
  }
}
window.onModalEstadoPHCChange = onModalEstadoPHCChange;

function enforceOfficialPHCSelectOptions() {
  const selectPHC = document.getElementById("modalEstadoPHC");
  if (!selectPHC) return;

  const currentOpts = Array.from(selectPHC.options).map(o => o.value).filter(v => v);
  const isMatch = currentOpts.length === ESTADOS_PHC_OFICIALES.length &&
    ESTADOS_PHC_OFICIALES.every(st => currentOpts.includes(st)) &&
    !currentOpts.includes("Bloqueada") &&
    !currentOpts.includes("Confirmada") &&
    !currentOpts.includes("Atendido en IPSA / Finalizada");

  if (!isMatch) {
    selectPHC.innerHTML = `
      <option value="" selected>-- Seleccione estado actual en PHC --</option>
      <option value="En progreso">En progreso</option>
      <option value="Finalizada">Finalizada</option>
      <option value="Inasistencia">Inasistencia</option>
      <option value="Pendiente">Pendiente</option>
      <option value="Novedad">Novedad</option>
      <option value="Error de dato">Error de dato</option>
    `;
  }
  selectPHC.onchange = () => onModalEstadoPHCChange();
}

let versionPromptDismissedFor = null;
try {
  versionPromptDismissedFor = sessionStorage.getItem("versionPromptDismissedFor") || localStorage.getItem("versionPromptDismissedFor");
} catch (e) { }

async function checkAppVersionFreshness() {
  try {
    // Si el usuario está auditando o interactuando con el modal, no interrumpir
    const fbModal = document.getElementById("feedbackModal");
    if (fbModal && fbModal.classList.contains("open")) return;

    const res = await fetch(`./static/version.json?_t=${Date.now()}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      const currentDismissed = sessionStorage.getItem("versionPromptDismissedFor") || localStorage.getItem("versionPromptDismissedFor") || versionPromptDismissedFor;
      if (data && data.version && data.version !== APP_CURRENT_VERSION && data.version !== currentDismissed) {
        showVersionUpdatePrompt(data.message || "Se ha publicado una nueva actualización del sistema.", data.version);
      }
    }
  } catch (e) { }
}

async function applyAppUpdateNow(newVersion) {
  try {
    sessionStorage.setItem("versionPromptDismissedFor", newVersion);
    localStorage.setItem("versionPromptDismissedFor", newVersion);
    await AgendaDB.clearDashboardCache();
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
    }
  } catch (e) { }
  const u = new URL(window.location.href);
  u.searchParams.set("_v", Date.now());
  window.location.replace(u.href);
}
window.applyAppUpdateNow = applyAppUpdateNow;

function showVersionUpdatePrompt(msg, newVersion) {
  if (document.getElementById("forceUpdateOverlay")) return;
  const overlay = document.createElement("div");
  overlay.id = "forceUpdateOverlay";
  overlay.style.cssText = `
    position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
    background: rgba(15, 23, 42, 0.95); z-index: 999999;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    color: #fff; font-family: 'Segoe UI', system-ui, sans-serif; text-align: center; padding: 20px;
  `;
  overlay.innerHTML = `
    <div style="background: #1e293b; border: 2px solid #0284c7; border-radius: 12px; padding: 30px; max-width: 500px; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.5);">
      <div style="font-size: 40px; margin-bottom: 12px; color: #38bdf8;"><i class="fa-solid fa-arrows-rotate"></i></div>
      <h2 style="font-size: 22px; font-weight: 700; margin-bottom: 10px; color: #f8fafc;">Actualización de Sistema Disponible</h2>
      <p style="font-size: 14px; color: #94a3b8; line-height: 1.5; margin-bottom: 24px;">
        ${escapeHtml(msg)}
      </p>
      <div style="display: flex; gap: 12px; justify-content: center;">
        <button id="btnDismissUpdate" style="background: #334155; color: #e2e8f0; border: none; border-radius: 6px; padding: 10px 20px; font-size: 14px; font-weight: 600; cursor: pointer; transition: background 0.2s;">
          Posponer
        </button>
        <button onclick="applyAppUpdateNow('${escapeHtml(newVersion)}')" style="background: #0284c7; color: white; border: none; border-radius: 6px; padding: 10px 24px; font-size: 14px; font-weight: 600; cursor: pointer; transition: background 0.2s;">
          Actualizar Ahora
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const btnDismiss = document.getElementById("btnDismissUpdate");
  if (btnDismiss) {
    btnDismiss.onclick = () => {
      versionPromptDismissedFor = newVersion;
      try {
        sessionStorage.setItem("versionPromptDismissedFor", newVersion);
        localStorage.setItem("versionPromptDismissedFor", newVersion);
      } catch (e) { }
      overlay.remove();
    };
  }
}

// Verificación periódica cada 10 minutos (sin eventos agresivos en focus/blur)
setInterval(checkAppVersionFreshness, 600000);

var dynamicLatestMonthRange = { dateFrom: "2026-10-01", dateTo: "" };
var currentLoadedDataset = "ultimo_mes";
var userHasCustomDateFilter = false;

var currentFilters = window.currentFilters || {
  periodo: "ultimo_mes", // ultimo_mes, fechas_previas, ambos
  ano: [],
  mes: [],
  dia: [],
  quincena: [],
  sede: [],
  cencos_medico: [],
  programa: [],
  profesional: [],
  estado_phc: [],
  dateFrom: "",
  dateTo: ""
};

var currentQuickFilters = new Set();
var currentQuickFilter = "all";
var currentTheme = localStorage.getItem("agendaweb_theme") || "light";
var chartProgramasMode = "programas"; // 'programas' | 'mora'
var chartSedesMode = "total"; // 'total' | 'avance'
var chartMesesMode = "total"; // 'total' | 'avance'
var isGlobalSelectionActive = false;
var focusedRowIndex = -1;
var columnVisibility = {
  hora: true,
  sede: true,
  doc: true,
  programa: true,
  estado_phc: true
};
try {
  const savedCols = JSON.parse(localStorage.getItem("agendaweb_column_prefs") || "null");
  if (savedCols) Object.assign(columnVisibility, savedCols);
} catch (e) { }

// Normalizar filtros existentes para garantizar arrays
(function normalizeCurrentFilters() {
  ['ano', 'mes', 'dia', 'quincena', 'sede', 'programa', 'profesional', 'estado_phc'].forEach(k => {
    if (!Array.isArray(currentFilters[k])) {
      currentFilters[k] = currentFilters[k] ? [currentFilters[k]] : [];
    }
  });
})();

var selectedPeriodos = window.selectedPeriodos || {
  ultimo_mes: true,
  fechas_previas: false
};

var rawDashboardData = null;
expandedMonths = window.expandedMonths || {};

var currentDetalleData = window.currentDetalleData || [];
var _citasByIdMap = null;
function getCitaFromActiveMap(id) {
  if (!id) return null;
  const strId = String(id);
  if (!_citasByIdMap) {
    _citasByIdMap = new Map();
    const len = currentDetalleData.length;
    for (let i = 0; i < len; i++) {
      const it = currentDetalleData[i];
      if (it && it.id_cita) _citasByIdMap.set(String(it.id_cita), it);
    }
  }
  return _citasByIdMap.get(strId) || null;
}
var _dashboardNeedsUpdate = true;
var filteredDetalleData = window.filteredDetalleData || [];
var currentPage = 1;
var pageSize = 50;
var selectedCita = null;
var selectedCitasSet = new Set();
var isBulkAuditMode = false;

function onPageSizeChange(val) {
  const newSize = parseInt(val, 10);
  if (!isNaN(newSize) && newSize > 0) {
    pageSize = newSize;
    currentPage = 1;
    renderTblDetallePage();
  }
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// =========================================================================
// AGENDAWEB INDEXEDDB CLIENT STORAGE & OFFLINE QUEUE (v1.01.048)
// Provee persistencia local ultra-rápida (0 ms de red al recargar) y cola offline
// =========================================================================

// Auto-invalidación de caché obsoleta de versiones anteriores
try {
  const cachedAppVer = localStorage.getItem("agendaweb_cached_app_version");
  if (cachedAppVer !== APP_CURRENT_VERSION) {
    AgendaDB.clearDashboardCache().then(() => {
      console.info(`[AgendaDB] Caché de IndexedDB purgada por cambio de versión a ${APP_CURRENT_VERSION}`);
    });
    localStorage.setItem("agendaweb_cached_app_version", APP_CURRENT_VERSION);
  }
} catch (eVer) { }

const AgendaDB = {
  DB_NAME: "AgendaWeb_ClientDB_v1",
  DB_VERSION: 1,
  STORE_DASHBOARD: "dashboard_cache",
  STORE_OFFLINE_QUEUE: "offline_queue",
  _dbPromise: null,

  async getDB() {
    if (this._dbPromise) return this._dbPromise;
    this._dbPromise = new Promise((resolve) => {
      if (typeof indexedDB === "undefined") {
        resolve(null);
        return;
      }
      try {
        const req = indexedDB.open(this.DB_NAME, this.DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(this.STORE_DASHBOARD)) {
            db.createObjectStore(this.STORE_DASHBOARD, { keyPath: "periodo" });
          }
          if (!db.objectStoreNames.contains(this.STORE_OFFLINE_QUEUE)) {
            db.createObjectStore(this.STORE_OFFLINE_QUEUE, { keyPath: "queueId", autoIncrement: true });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => {
          console.warn("[AgendaDB] Error abriendo IndexedDB:", req.error);
          resolve(null);
        };
      } catch (e) {
        console.warn("[AgendaDB] IndexedDB no disponible:", e);
        resolve(null);
      }
    });
    return this._dbPromise;
  },

  async getCachedDashboard(periodo) {
    try {
      const db = await this.getDB();
      if (!db) return null;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction([this.STORE_DASHBOARD], "readonly");
          const store = tx.objectStore(this.STORE_DASHBOARD);
          const req = store.get(periodo);
          req.onsuccess = () => {
            const entry = req.result;
            if (entry && entry.version === APP_CURRENT_VERSION) {
              resolve(entry);
            } else {
              resolve(null);
            }
          };
          req.onerror = () => resolve(null);
        } catch (e) { resolve(null); }
      });
    } catch (e) { return null; }
  },

  async clearDashboardCache() {
    try {
      const db = await this.getDB();
      if (!db) return false;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction([this.STORE_DASHBOARD], "readwrite");
          const store = tx.objectStore(this.STORE_DASHBOARD);
          store.clear();
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch (e) { resolve(false); }
      });
    } catch (e) { return false; }
  },

  async setCachedDashboard(periodo, data, version) {
    try {
      const db = await this.getDB();
      if (!db) return false;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction([this.STORE_DASHBOARD], "readwrite");
          const store = tx.objectStore(this.STORE_DASHBOARD);
          store.put({ periodo, data, version: version || APP_CURRENT_VERSION, timestamp: Date.now() });
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch (e) { resolve(false); }
      });
    } catch (e) { return false; }
  },

  async addOfflineAudit(item) {
    try {
      const db = await this.getDB();
      if (!db) {
        const q = JSON.parse(localStorage.getItem("agendaweb_offline_queue") || "[]");
        q.push({ ...item, queuedAt: Date.now(), queueId: Date.now() + Math.random() });
        localStorage.setItem("agendaweb_offline_queue", JSON.stringify(q));
        return true;
      }
      return new Promise((resolve) => {
        try {
          const tx = db.transaction([this.STORE_OFFLINE_QUEUE], "readwrite");
          const store = tx.objectStore(this.STORE_OFFLINE_QUEUE);
          store.add({ ...item, queuedAt: Date.now() });
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch (e) { resolve(false); }
      });
    } catch (e) { return false; }
  },

  async getOfflineAudits() {
    try {
      const db = await this.getDB();
      if (!db) {
        return JSON.parse(localStorage.getItem("agendaweb_offline_queue") || "[]");
      }
      return new Promise((resolve) => {
        try {
          const tx = db.transaction([this.STORE_OFFLINE_QUEUE], "readonly");
          const store = tx.objectStore(this.STORE_OFFLINE_QUEUE);
          const req = store.getAll();
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => resolve([]);
        } catch (e) { resolve([]); }
      });
    } catch (e) { return []; }
  },

  async clearOfflineAudit(queueId) {
    try {
      const db = await this.getDB();
      if (!db) {
        let q = JSON.parse(localStorage.getItem("agendaweb_offline_queue") || "[]");
        q = q.filter(x => x.queueId !== queueId);
        localStorage.setItem("agendaweb_offline_queue", JSON.stringify(q));
        return true;
      }
      return new Promise((resolve) => {
        try {
          const tx = db.transaction([this.STORE_OFFLINE_QUEUE], "readwrite");
          const store = tx.objectStore(this.STORE_OFFLINE_QUEUE);
          store.delete(queueId);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch (e) { resolve(false); }
      });
    } catch (e) { return false; }
  }
};

async function processOfflineAuditsQueue() {
  const badge = document.getElementById("badgeOfflineQueue");
  const countSpan = document.getElementById("offlineQueueCount");
  try {
    const queue = await AgendaDB.getOfflineAudits();
    if (!queue || queue.length === 0) {
      if (badge) badge.style.display = "none";
      return;
    }
    if (badge) {
      badge.style.display = "inline-flex";
      if (countSpan) countSpan.innerText = queue.length;
    }

    if (!navigator.onLine) return;

    let syncedCount = 0;
    for (const item of queue) {
      try {
        let sent = false;
        if (isLocalhost) {
          const res = await fetch("/api/feedback", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item.payload)
          });
          if (res.ok) sent = true;
        } else if (OFFICIAL_APPS_SCRIPT_URL) {
          await fetch(OFFICIAL_APPS_SCRIPT_URL, {
            method: "POST",
            mode: "no-cors",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item.payload)
          });
          sent = true;
        }
        if (sent) {
          await AgendaDB.clearOfflineAudit(item.queueId);
          syncedCount++;
        }
      } catch (errSyncOne) {
        console.warn("[OfflineQueue] Error enviando auditoría pendiente:", errSyncOne);
        break;
      }
    }

    const remaining = await AgendaDB.getOfflineAudits();
    if (remaining.length === 0) {
      if (badge) badge.style.display = "none";
      if (syncedCount > 0) showToast(`✓ ${syncedCount} auditoría(s) pendientes sincronizadas exitosamente`);
    } else {
      if (countSpan) countSpan.innerText = remaining.length;
    }
  } catch (e) {
    console.warn("[OfflineQueue] Error procesando cola:", e);
  }
}

// Búsqueda y resaltado de términos coincidentes
function highlightSearchMatch(text, query) {
  if (text === null || text === undefined) return "";
  const str = String(text);
  if (!query || query.trim().length === 0) return escapeHtml(str);
  const qClean = removeAccents(query.trim()).toLowerCase();
  const strClean = removeAccents(str).toLowerCase();
  const idx = strClean.indexOf(qClean);
  if (idx === -1) return escapeHtml(str);

  const before = escapeHtml(str.substring(0, idx));
  const match = escapeHtml(str.substring(idx, idx + qClean.length));
  const after = highlightSearchMatch(str.substring(idx + qClean.length), query);
  return `${before}<mark class="search-highlight">${match}</mark>${after}`;
}

var localFeedbackStore = {};
try {
  localFeedbackStore = JSON.parse(localStorage.getItem("agendaweb_local_feedbacks") || "{}");
} catch (e) { }

function saveLocalFeedback(idCita, rec, skipStorageSave = false) {
  const cid = String(idCita);
  const existing = localFeedbackStore[cid];
  if (existing) {
    const prevHistory = Array.isArray(existing.historial) ? [...existing.historial] : [];
    const prevAudit = existing.auditor || existing.estado_phc || existing.estado;
    if (prevAudit && (!rec.historial || rec.historial.length === 0)) {
      const prevSnapshot = {
        estado_phc: existing.estado_phc || existing.estado || "Confirmada",
        nota_aclaratoria: existing.nota_aclaratoria || existing.estado || "",
        observacion: existing.observacion || "",
        auditor: existing.auditor || "",
        fecha_gestion: existing.fecha_gestion || new Date().toLocaleString('es-CO')
      };
      const lastEntry = prevHistory[prevHistory.length - 1];
      const isDup = lastEntry &&
        lastEntry.estado_phc === prevSnapshot.estado_phc &&
        lastEntry.nota_aclaratoria === prevSnapshot.nota_aclaratoria &&
        lastEntry.observacion === prevSnapshot.observacion &&
        lastEntry.auditor === prevSnapshot.auditor;
      if (!isDup) {
        prevHistory.push(prevSnapshot);
      }
      rec.historial = prevHistory;
    } else if (rec.historial) {
      // already provided
    } else {
      rec.historial = prevHistory;
    }
  } else if (!rec.historial) {
    rec.historial = [];
  }

  localFeedbackStore[cid] = rec;
  invalidateFeedbackCache();
  if (!skipStorageSave) {
    try {
      localStorage.setItem("agendaweb_local_feedbacks", JSON.stringify(localFeedbackStore));
    } catch (e) { }
  }
}

var rawComboOptions = window.rawComboOptions || {
  sedes: [],
  programas: [],
  profesionales: [],
  auditores: []
};


var chartProgramasInst = null;
var chartSedesPctInst = null;
var chartMesesInst = null;
var chartResolutividadPostAuditoriaInst = null;
var chartCierreForzadoInst = null;


if (typeof Chart !== 'undefined' && typeof ChartDataLabels !== 'undefined') {
  try {
    Chart.register(ChartDataLabels);
  } catch (e) {
    console.warn("ChartDataLabels no se pudo registrar:", e);
  }
}

// --- SISTEMA DE ORDENAMIENTO DE TABLAS POR CABECERA (3 ESTADOS: ASC -> DESC -> POR DEFECTO) ---
const tableSortConfig = {
  tblSedes: { colIndex: -1, dir: 'default' },
  tblMedicos: { colIndex: -1, dir: 'default' },
  tblDetalle: { colIndex: -1, dir: 'default' }
};

const tableColumnKeys = {
  tblSedes: [
    { key: "NOMBRE IPS", type: "string" },
    { key: "pendientes", type: "number" },
    { key: "en_progreso", type: "number" },
    { key: "sin_auditar", type: "number" },
    { key: "pct_gestion", type: "number" }
  ],


  tblMedicos: [
    { key: "NOMBRE PROFESIONAL", type: "string" },
    { key: "identificacion", type: "string" },
    { key: "NOMBRE IPS", type: "string" },
    { key: "estado_medico", type: "string" },
    { key: "pendientes", type: "number" }
  ],

  tblDetalle: [
    null, // Checkbox de Selección Múltiple
    { key: "fecha", type: "date" },
    { key: "hora", type: "time" },
    { key: "sede", type: "string" },
    { key: "doc", type: "string" },
    { key: "identificacion", type: "string" },
    { key: "paciente", type: "string" },
    { key: "programa", type: "string" },
    { key: "profesional", type: "string" },
    { key: "estado_phc", type: "string" },
    null // Acción
  ]
};

let currentSedesData = [];
let currentMedicosData = [];

function handleHeaderClick(tableId, colIndex) {
  const mapping = tableColumnKeys[tableId];
  if (!mapping || !mapping[colIndex]) return;

  const cfg = tableSortConfig[tableId];

  if (cfg.colIndex !== colIndex) {
    cfg.colIndex = colIndex;
    cfg.dir = 'asc';
  } else {
    if (cfg.dir === 'asc') {
      cfg.dir = 'desc';
    } else if (cfg.dir === 'desc') {
      cfg.dir = 'default';
      cfg.colIndex = -1;
    } else {
      cfg.dir = 'asc';
    }
  }

  updateHeaderIcons(tableId);

  if (tableId === 'tblSedes') {
    renderTblSedes();
  } else if (tableId === 'tblMedicos') {
    renderTblMedicos();
  } else if (tableId === 'tblDetalle') {
    applyClientSearchAndPaginate();
  }
}

function updateHeaderIcons(tableId) {
  const table = document.getElementById(tableId);
  if (!table) return;

  const headers = table.querySelectorAll("thead th");
  const cfg = tableSortConfig[tableId];

  headers.forEach((th, idx) => {
    const oldIcon = th.querySelector(".sort-icon");
    if (oldIcon) oldIcon.remove();

    const mapping = tableColumnKeys[tableId];
    if (!mapping || !mapping[idx]) return;

    th.style.cursor = "pointer";
    th.title = "Haz clic para ordenar: 1º Menor a Mayor/A-Z, 2º Mayor a Menor/Z-A, 3º Orden por defecto";

    const icon = document.createElement("i");
    if (cfg.colIndex === idx && cfg.dir !== 'default') {
      icon.className = `fa-solid ${cfg.dir === 'asc' ? 'fa-sort-up' : 'fa-sort-down'} sort-icon sort-icon-active`;
    } else {
      icon.className = "fa-solid fa-sort sort-icon sort-icon-inactive";
    }
    icon.style.marginLeft = "6px";
    th.appendChild(icon);
  });
}

function setupTableSortListeners() {
  ['tblSedes', 'tblMedicos', 'tblDetalle'].forEach(tableId => {
    const table = document.getElementById(tableId);
    if (!table) return;

    const headers = table.querySelectorAll("thead th");
    headers.forEach((th, colIdx) => {
      const mapping = tableColumnKeys[tableId];
      if (!mapping || !mapping[colIdx]) return;

      th.onclick = (e) => {
        e.stopPropagation();
        handleHeaderClick(tableId, colIdx);
      };
    });
    updateHeaderIcons(tableId);
  });
}


// =========================================================================
// GESTIÓN DEL WEB WORKER EN SEGUNDO PLANO (CÓMPUTO ASÍNCRONO)
// =========================================================================
var appWorker = null;
var _workerReady = false;
var _workerReqId = 0;

function initAppWorker() {
  if (typeof Worker === "undefined") {
    console.info("[WebWorker] Web Workers no soportados en este entorno. Usando cálculo local.");
    return;
  }

  try {
    appWorker = new Worker("./static/worker.js?v=20261209_V01_1.02.047");

    appWorker.onmessage = function (e) {
      const msg = e.data;
      if (!msg) return;
      if (msg.type === "FILTERS_APPLIED") {
        if (msg.reqId !== _workerReqId) return;
        if (msg.data) {
          applyRenderedDataToUI(msg.data);
        } else {
          // Si el worker devolvió nulo, fallback inmediato en hilo principal
          const fallbackData = applyClientFiltersToData(rawDashboardData, currentFilters);
          applyRenderedDataToUI(fallbackData);
        }
      } else if (msg.type === "RAW_DATA_SET") {
        renderCurrentDataState();
      } else if (msg.type === "DATASET_MISMATCH") {
        console.info(`[WebWorker] Dataset mismatch (Worker: ${msg.workerDataset}, Solicitado: ${msg.requestedDataset}). Filtrando síncronamente mientras el worker se sincroniza...`);
        const fallbackData = applyClientFiltersToData(rawDashboardData, currentFilters);
        applyRenderedDataToUI(fallbackData);
      } else if (msg.type === "READY") {
        _workerReady = true;
        console.log("[WebWorker] Worker en segundo plano listo para cómputo asíncrono.");
        if (rawDashboardData) {
          appWorker.postMessage({
            type: "SET_RAW_DATA",
            rawData: rawDashboardData,
            localFbStore: localFeedbackStore
          });
        }
      } else if (msg.type === "ERROR") {
        console.warn("[WebWorker Error] Fallback al hilo principal:", msg.error);
        const fallbackData = applyClientFiltersToData(rawDashboardData, currentFilters);
        applyRenderedDataToUI(fallbackData);
      }
    };

    appWorker.onerror = function (err) {
      console.warn("[WebWorker] Error en worker externo. Desactivando worker y usando cálculo local:", err);
      _workerReady = false;
      const fallbackData = applyClientFiltersToData(rawDashboardData, currentFilters);
      applyRenderedDataToUI(fallbackData);
    };
  } catch (err) {
    console.info("[WebWorker] Worker externo restringido por política. Usando cálculo directo optimizado.");
    _workerReady = false;
    appWorker = null;
  }
}


function initApp() {
  console.log("Inicializando AGENDAWEB Dashboard con Multi-Select...");
  initAppWorker();
  isUserSearching = false;
  const wipeSearchInput = () => {
    isUserSearching = false;
    const s = document.getElementById("searchDetalleCitas") || document.getElementById("searchDetalle");
    if (s) s.value = "";
    const b = document.getElementById("btnClearSearchDetalle");
    if (b) b.style.display = "none";
  };
  wipeSearchInput();
  window.addEventListener("pageshow", wipeSearchInput);
  window.addEventListener("load", wipeSearchInput);
  setTimeout(wipeSearchInput, 100);
  setTimeout(wipeSearchInput, 300);
  setTimeout(wipeSearchInput, 800);
  setupTableSortListeners();
  initTheme();
  checkFavoriteFilterButton();
  applyColumnVisibility();

  // Sincronizar pageSize con selector HTML si existe
  const selectPageSizeEl = document.getElementById("selectPageSize");
  if (selectPageSizeEl && selectPageSizeEl.value) {
    const parsedPageSize = parseInt(selectPageSizeEl.value, 10);
    if (!isNaN(parsedPageSize) && parsedPageSize > 0) {
      pageSize = parsedPageSize;
    }
  }

  // Sincronizar inputs con rango de fechas por defecto (últimos 3 meses calendario a hoy)
  const defaultInitRange = computeDefaultDateRange();
  if (!currentFilters.dateFrom) currentFilters.dateFrom = defaultInitRange.dateFrom;
  if (!currentFilters.dateTo) currentFilters.dateTo = defaultInitRange.dateTo;
  const dfInit = document.getElementById("dateFrom");
  const dtInit = document.getElementById("dateTo");
  if (dfInit) dfInit.value = currentFilters.dateFrom;
  if (dtInit) dtInit.value = currentFilters.dateTo;

  fetchDashboardData();
  fetchConfig();
  processOfflineAuditsQueue();
  window.addEventListener("online", () => {
    console.info("[Red] Conexión a internet restablecida. Sincronizando cola offline...");
    processOfflineAuditsQueue();
  });
  setInterval(processOfflineAuditsQueue, 30000);

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".multi-select-box")) {
      closeAllMultiSelects();
    }
    if (!e.target.closest("#cardFilter_fechas")) {
      closeDatePresetsPopover();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeAllMultiSelects();
      closeDatePresetsPopover();
    }
  });
}

if (document.readyState === "complete" || document.readyState === "interactive") {
  initApp();
} else {
  document.addEventListener("DOMContentLoaded", initApp);
}

const _accentCache = new Map();
function removeAccents(str) {
  if (!str) return "";
  const s = String(str);
  const cached = _accentCache.get(s);
  if (cached !== undefined) return cached;
  let res;
  if (/^[\x00-\x7F]*$/.test(s)) {
    res = s.toLowerCase().trim();
  } else {
    res = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }
  if (_accentCache.size < 60000) _accentCache.set(s, res);
  return res;
}

const SPANISH_MONTH_NAMES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function parseDateParts(fechaStr) {
  if (!fechaStr) return null;
  const s = String(fechaStr).trim();
  if (s.includes("/")) {
    const p = s.split("/");
    if (p.length === 3) {
      const d = parseInt(p[0], 10);
      const m = parseInt(p[1], 10);
      const y = parseInt(p[2], 10);
      if (!isNaN(d) && !isNaN(m) && !isNaN(y)) {
        return { dia: d, mesNum: m, ano: y, mesName: SPANISH_MONTH_NAMES[m - 1] || "" };
      }
    }
  } else if (s.includes("-")) {
    const p = s.split("-");
    if (p.length === 3) {
      if (p[0].length === 4) {
        const y = parseInt(p[0], 10);
        const m = parseInt(p[1], 10);
        const d = parseInt(p[2], 10);
        if (!isNaN(d) && !isNaN(m) && !isNaN(y)) {
          return { dia: d, mesNum: m, ano: y, mesName: SPANISH_MONTH_NAMES[m - 1] || "" };
        }
      } else {
        const d = parseInt(p[0], 10);
        const m = parseInt(p[1], 10);
        const y = parseInt(p[2], 10);
        if (!isNaN(d) && !isNaN(m) && !isNaN(y)) {
          return { dia: d, mesNum: m, ano: y, mesName: SPANISH_MONTH_NAMES[m - 1] || "" };
        }
      }
    }
  }
  return null;
}

function parseIsoDate(fechaStr) {
  const dp = parseDateParts(fechaStr);
  if (!dp) return "";
  const y = dp.ano;
  const m = String(dp.mesNum).padStart(2, '0');
  const d = String(dp.dia).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Determina por defecto el rango de fechas de los últimos 3 meses calendario:
// desde el 1er día de hace 2 meses hasta la fecha actual (ej. para 09/12/2026 -> 01/10/2026 a 09/12/2026)
function computeDefaultDateRange(data) {
  const now = new Date();
  const curY = now.getFullYear();
  const curM = now.getMonth(); // 0 = Ene, 11 = Dic
  const curD = now.getDate();

  // Fecha 'Hasta': fecha actual del sistema en formato ISO YYYY-MM-DD (ej. 2026-12-09)
  const curMStr = String(curM + 1).padStart(2, '0');
  const curDStr = String(curD).padStart(2, '0');
  const dateTo = `${curY}-${curMStr}-${curDStr}`;

  // Fecha 'Desde': 1er día de hace 2 meses calendario (últimos 3 meses calendario, ej. 2026-10-01)
  const startWindowDate = new Date(curY, curM - 2, 1);
  const startY = startWindowDate.getFullYear();
  const startMStr = String(startWindowDate.getMonth() + 1).padStart(2, '0');
  const dateFrom = `${startY}-${startMStr}-01`;

  return { dateFrom, dateTo };
}

// Alias para compatibilidad total con llamadas previas
function computeLatestMonthDateRange(data) {
  return computeDefaultDateRange(data);
}

// Calcula el rango de fechas efectivo según el período seleccionado (ultimo_mes, fechas_previas, ambos)
function computePeriodDateRange(data, periodo) {
  const latest = computeLatestMonthDateRange(data);
  const pVal = periodo || "ultimo_mes";
  if (pVal === "ultimo_mes") {
    return latest;
  }

  let minIso = "";
  let maxIso = "";
  if (data && Array.isArray(data.detalle_pendientes)) {
    data.detalle_pendientes.forEach(it => {
      const iso = parseIsoDate(it.fecha);
      if (iso) {
        if (!minIso || iso < minIso) minIso = iso;
        if (!maxIso || iso > maxIso) maxIso = iso;
      }
    });
  }

  let fromDate = "2026-01-01";
  if (minIso && minIso.length >= 7) {
    fromDate = `${minIso.slice(0, 7)}-01`;
  }

  if (pVal === "fechas_previas") {
    if (latest.dateFrom && latest.dateFrom.length >= 7) {
      const parts = latest.dateFrom.split("-");
      const ly = parseInt(parts[0], 10);
      const lm = parseInt(parts[1], 10);
      const prevMonthLast = new Date(ly, lm - 1, 0);
      const py = prevMonthLast.getFullYear();
      const pm = String(prevMonthLast.getMonth() + 1).padStart(2, '0');
      const pd = String(prevMonthLast.getDate()).padStart(2, '0');
      return {
        dateFrom: fromDate,
        dateTo: `${py}-${pm}-${pd}`
      };
    }
    return {
      dateFrom: fromDate,
      dateTo: maxIso || latest.dateTo
    };
  }

  // ambos
  return {
    dateFrom: fromDate,
    dateTo: latest.dateTo
  };
}

// --- ATAJOS RÁPIDOS DE FECHA Y PRESETS DE CALENDARIO ---
function getActiveYear() {
  if (currentFilters.dateFrom && currentFilters.dateFrom.length >= 4) {
    return parseInt(currentFilters.dateFrom.substring(0, 4), 10);
  }
  if (dynamicLatestMonthRange.dateFrom && dynamicLatestMonthRange.dateFrom.length >= 4) {
    return parseInt(dynamicLatestMonthRange.dateFrom.substring(0, 4), 10);
  }
  return new Date().getFullYear();
}

function getActiveMonth() {
  if (currentFilters.dateFrom && currentFilters.dateFrom.length >= 7) {
    return parseInt(currentFilters.dateFrom.substring(5, 7), 10);
  }
  if (dynamicLatestMonthRange.dateFrom && dynamicLatestMonthRange.dateFrom.length >= 7) {
    return parseInt(dynamicLatestMonthRange.dateFrom.substring(5, 7), 10);
  }
  return new Date().getMonth() + 1;
}


// =========================================================================
// GESTIÓN DE POPOVER DE ATAJOS Y FILTROS DE FECHAS (AÑO, MES Y DÍA)
// =========================================================================

var currentDatePresetsTab = "presets"; // 'presets' | 'selectors'

function switchDatePresetsTab(tabKey) {
  currentDatePresetsTab = tabKey || "presets";
  const btnPresets = document.getElementById("tabBtnPresets");
  const btnSelectors = document.getElementById("tabBtnSelectors");
  const panePresets = document.getElementById("datePresetsTabContent_presets");
  const paneSelectors = document.getElementById("datePresetsTabContent_selectors");

  if (btnPresets) btnPresets.classList.toggle("active", currentDatePresetsTab === "presets");
  if (btnSelectors) btnSelectors.classList.toggle("active", currentDatePresetsTab === "selectors");
  if (panePresets) panePresets.style.display = currentDatePresetsTab === "presets" ? "block" : "none";
  if (paneSelectors) {
    paneSelectors.style.display = currentDatePresetsTab === "selectors" ? "block" : "none";
    if (currentDatePresetsTab === "selectors") {
      updateDatePresetsPopoverContent();
    }
  }
}

function updateDatePresetsTriggerBadge() {
  const badge = document.getElementById("badgeDatePresetsActive");
  const tabDot = document.getElementById("tabActiveSelectorsDot");
  const totalActive = (currentFilters.ano?.length || 0) + (currentFilters.mes?.length || 0) + (currentFilters.dia?.length || 0);

  if (badge) {
    if (totalActive > 0) {
      badge.textContent = String(totalActive);
      badge.style.display = "inline-flex";
    } else {
      badge.style.display = "none";
    }
  }
  if (tabDot) {
    tabDot.style.display = totalActive > 0 ? "inline-block" : "none";
  }
}

function updateDatePresetsPopoverContent() {
  updateDatePresetsTriggerBadge();
  const popover = document.getElementById("datePresetsPopover");
  if (!popover || popover.style.display === "none") return;

  // 1. Renderizar años
  const yearsGrid = document.getElementById("popoverYearsGrid");
  if (yearsGrid) {
    const rawAnos = (currentFilterOptions.ano && currentFilterOptions.ano.length > 0) ? currentFilterOptions.ano : [2026];
    const selectedAnos = new Set((currentFilters.ano || []).map(String));
    let yearsHtml = "";
    rawAnos.forEach(ano => {
      const isSel = selectedAnos.has(String(ano));
      yearsHtml += `<button type="button" class="btn-sub-chip ${isSel ? 'is-selected' : ''}" onclick="toggleDatePresetFilter('ano', '${ano}')">${ano}</button>`;
    });
    yearsGrid.innerHTML = yearsHtml;
  }

  // 2. Renderizar meses (12 meses con nombres cortos en español)
  const monthsGrid = document.getElementById("popoverMonthsGrid");
  if (monthsGrid) {
    const selectedMeses = new Set((currentFilters.mes || []).map(m => removeAccents(String(m).trim().toLowerCase())));
    const shortNames = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
    let monthsHtml = "";
    SPANISH_MONTH_NAMES.forEach((mName, idx) => {
      const isSel = selectedMeses.has(removeAccents(mName));
      const sName = shortNames[idx] || mName;
      monthsHtml += `<button type="button" class="btn-month-chip ${isSel ? 'is-selected' : ''}" onclick="toggleDatePresetFilter('mes', '${mName}')" title="${mName.toUpperCase()}">${sName}</button>`;
    });
    monthsGrid.innerHTML = monthsHtml;
  }

  // 3. Renderizar días (1 a 31)
  const daysGrid = document.getElementById("popoverDaysGrid");
  if (daysGrid) {
    const selectedDias = new Set((currentFilters.dia || []).map(Number));
    let daysHtml = "";
    for (let d = 1; d <= 31; d++) {
      const isSel = selectedDias.has(d);
      daysHtml += `<button type="button" class="btn-day-chip ${isSel ? 'is-selected' : ''}" onclick="toggleDatePresetFilter('dia', ${d})">${d}</button>`;
    }
    daysGrid.innerHTML = daysHtml;
  }
}

async function toggleDatePresetFilter(key, val) {
  currentPage = 1;
  toggleMultiSelectOption(key, val, true);
  updateDatePresetsPopoverContent();

  if (key === 'mes') {
    const selectedMeses = currentFilters.mes || [];
    if (selectedMeses.length > 0) {
      const y = (currentFilters.ano && currentFilters.ano.length > 0) ? parseInt(currentFilters.ano[0], 10) : getActiveYear();
      const monthIndices = selectedMeses.map(m => {
        const idx = SPANISH_MONTH_NAMES.findIndex(sp => removeAccents(sp) === removeAccents(String(m).trim().toLowerCase()));
        return idx >= 0 ? idx + 1 : null;
      }).filter(Boolean);

      if (monthIndices.length > 0) {
        const minM = Math.min(...monthIndices);
        const maxM = Math.max(...monthIndices);
        const minIso = `${y}-${String(minM).padStart(2, '0')}-01`;
        const lastDay = new Date(y, maxM, 0).getDate();
        const maxIso = `${y}-${String(maxM).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

        const df = document.getElementById("dateFrom");
        const dt = document.getElementById("dateTo");
        if (df) df.value = minIso;
        if (dt) dt.value = maxIso;
        currentFilters.dateFrom = minIso;
        currentFilters.dateTo = maxIso;
        userHasCustomDateFilter = true;
        await onCustomDateRangeChange();
        return;
      }
    }
  } else if (key === 'ano') {
    if (currentFilters.ano && currentFilters.ano.length > 0) {
      const y = parseInt(currentFilters.ano[0], 10);
      const minIso = `${y}-01-01`;
      const maxIso = `${y}-12-31`;
      const df = document.getElementById("dateFrom");
      const dt = document.getElementById("dateTo");
      if (df) df.value = minIso;
      if (dt) dt.value = maxIso;
      currentFilters.dateFrom = minIso;
      currentFilters.dateTo = maxIso;
      userHasCustomDateFilter = true;
      await onCustomDateRangeChange();
      return;
    }
  }
}

async function clearDateSubFilter(key) {
  currentPage = 1;
  currentFilters[key] = [];
  updateDatePresetsPopoverContent();
  if (key === 'mes' || key === 'ano') {
    const y = getActiveYear();
    const minIso = `${y}-01-01`;
    const maxIso = `${y}-12-31`;
    const df = document.getElementById("dateFrom");
    const dt = document.getElementById("dateTo");
    if (df) df.value = minIso;
    if (dt) dt.value = maxIso;
    currentFilters.dateFrom = minIso;
    currentFilters.dateTo = maxIso;
    userHasCustomDateFilter = true;
    await onCustomDateRangeChange();
    return;
  }
  renderCurrentDataState();
}

function toggleDatePresetsPopover(e) {
  if (e) e.stopPropagation();
  const popover = document.getElementById("datePresetsPopover");
  if (!popover) return;
  const isShown = popover.style.display !== "none";
  if (isShown) {
    popover.style.display = "none";
  } else {
    closeAllMultiSelects();
    popover.style.display = "block";
    updateDatePresetsPopoverContent();
  }
}

function closeDatePresetsPopover() {
  const popover = document.getElementById("datePresetsPopover");
  if (popover) popover.style.display = "none";
}

function setDateRangeAndApply(fromIso, toIso) {
  const df = document.getElementById("dateFrom");
  const dt = document.getElementById("dateTo");
  if (df) df.value = fromIso || "";
  if (dt) dt.value = toIso || "";
  currentFilters.dateFrom = fromIso || "";
  currentFilters.dateTo = toIso || "";
  userHasCustomDateFilter = true;
  closeDatePresetsPopover();
  updateDatePresetsTriggerBadge();
  onCustomDateRangeChange();
}

function applyDatePresetMonth(monthNum, yearNum) {
  const y = yearNum || getActiveYear();
  const mm = String(monthNum).padStart(2, '0');
  const lastDay = new Date(y, monthNum, 0).getDate();
  const dd = String(lastDay).padStart(2, '0');
  const fromIso = `${y}-${mm}-01`;
  const toIso = `${y}-${mm}-${dd}`;
  setDateRangeAndApply(fromIso, toIso);
}

function applyDatePreset(presetKey) {
  const activeY = getActiveYear();
  const activeM = getActiveMonth();

  const dMax = (dynamicLatestMonthRange && dynamicLatestMonthRange.dateTo) || (rawDashboardData?.detalle_pendientes ? parseIsoDate(rawDashboardData.detalle_pendientes[0]?.fecha) : null) || new Date().toISOString().slice(0, 10);
  const partsMax = dMax.split("-");
  const maxYear = parseInt(partsMax[0], 10) || activeY;
  const maxMonth = parseInt(partsMax[1], 10) || activeM;

  if (presetKey === "last_three_months" || presetKey === "default_three_months" || presetKey === "last_two_months" || presetKey === "default_two_months") {
    const range = computeDefaultDateRange(rawDashboardData);
    currentFilters.ano = [];
    currentFilters.mes = [];
    currentFilters.dia = [];
    setDateRangeAndApply(range.dateFrom, range.dateTo);
  } else if (presetKey === "current_month") {
    const fromIso = `${maxYear}-${String(maxMonth).padStart(2, '0')}-01`;
    currentFilters.ano = [];
    currentFilters.mes = [];
    currentFilters.dia = [];
    setDateRangeAndApply(fromIso, dMax);
  } else if (presetKey === "prev_month") {
    let prevM = maxMonth - 1;
    let prevY = maxYear;
    if (prevM < 1) {
      prevM = 12;
      prevY -= 1;
    }
    const mm = String(prevM).padStart(2, '0');
    const lastDay = new Date(prevY, prevM, 0).getDate();
    const fromIso = `${prevY}-${mm}-01`;
    const toIso = `${prevY}-${mm}-${String(lastDay).padStart(2, '0')}`;
    currentFilters.ano = [];
    currentFilters.mes = [];
    currentFilters.dia = [];
    setDateRangeAndApply(fromIso, toIso);
  } else if (presetKey === "full_year") {
    currentFilters.ano = [String(maxYear)];
    currentFilters.mes = [];
    currentFilters.dia = [];
    setDateRangeAndApply(`${maxYear}-01-01`, `${maxYear}-12-31`);
  } else if (presetKey === "all_time") {
    currentFilters.ano = [];
    currentFilters.mes = [];
    currentFilters.dia = [];
    setDateRangeAndApply("", "");
  } else if (presetKey === "last_15_days") {
    const dEnd = new Date(dMax + "T12:00:00");
    const dStart = new Date(dEnd.getTime() - 14 * 24 * 60 * 60 * 1000);
    currentFilters.ano = [];
    currentFilters.mes = [];
    currentFilters.dia = [];
    setDateRangeAndApply(dStart.toISOString().slice(0, 10), dMax);
  } else if (presetKey === "last_30_days") {
    const dEnd = new Date(dMax + "T12:00:00");
    const dStart = new Date(dEnd.getTime() - 29 * 24 * 60 * 60 * 1000);
    currentFilters.ano = [];
    currentFilters.mes = [];
    currentFilters.dia = [];
    setDateRangeAndApply(dStart.toISOString().slice(0, 10), dMax);
  }
}

function updateHeaderMeta(dataSource, lastUpdateInfo) {
  const updateEl = document.getElementById("updateDate");
  if (!updateEl) return;
  let maxDateStr = "";
  if (lastUpdateInfo && lastUpdateInfo.last_date) {
    maxDateStr = String(lastUpdateInfo.last_date).trim();
  }
  if (rawDashboardData && Array.isArray(rawDashboardData.detalle_pendientes)) {
    rawDashboardData.detalle_pendientes.forEach(it => {
      const iso = parseIsoDate(it.fecha);
      if (iso && (!maxDateStr || iso > maxDateStr)) {
        maxDateStr = iso;
      }
    });
  }
  if (maxDateStr) {
    const parts = parseDateParts(maxDateStr);
    if (parts) {
      updateEl.innerHTML = `${parts.dia} de ${parts.mesName} de ${parts.ano}<br><small>Fecha de actualización</small>`;
      updateEl.title = `Fecha de corte de datos: ${parts.dia} de ${parts.mesName} de ${parts.ano}`;
    }
  }
}

function calculateMoraDias(fechaStr) {
  const dp = parseDateParts(fechaStr);
  if (!dp) {
    return { dias: 0, label: "N/D", badgeClass: "badge-mora-green", bracket: "reciente", title: "Sin fecha registrada" };
  }
  const dateObj = new Date(dp.ano, dp.mesNum - 1, dp.dia);
  const now = new Date();
  const diffTime = now.getTime() - dateObj.getTime();
  const dias = Math.max(0, Math.floor(diffTime / (1000 * 60 * 60 * 24)));

  if (dias <= 7) {
    return { dias, label: `${dias}d`, badgeClass: "badge-mora-green", bracket: "reciente", title: `Antigüedad: ${dias} días (Reciente)` };
  } else if (dias <= 15) {
    return { dias, label: `${dias}d`, badgeClass: "badge-mora-yellow", bracket: "moderada", title: `Antigüedad: ${dias} días (Moderada)` };
  } else if (dias <= 30) {
    return { dias, label: `${dias}d`, badgeClass: "badge-mora-orange", bracket: "alta", title: `Antigüedad: ${dias} días (Alta)` };
  } else {
    return { dias, label: `${dias}d`, badgeClass: "badge-mora-red", bracket: "critica", title: `Antigüedad: ${dias} días (Mora Crítica)` };
  }
}

function getDoctorSpecialty(profName) {
  if (!rawDashboardData || !rawDashboardData.detalle_pendientes) return "Medicina General";
  if (!window._docSpecMap) {
    const map = {};
    rawDashboardData.detalle_pendientes.forEach(d => {
      const p = d.profesional;
      if (!p) return;
      if (!map[p]) map[p] = {};
      const prog = d.programa || "Medicina General";
      map[p][prog] = (map[p][prog] || 0) + 1;
    });
    window._docSpecMap = {};
    for (const [prof, progs] of Object.entries(map)) {
      const sorted = Object.entries(progs).sort((a, b) => b[1] - a[1]);
      window._docSpecMap[prof] = sorted[0][0];
    }
  }
  return window._docSpecMap[profName] || "Medicina General";
}

const CANONICAL_CENCOS_MAP = {
  "apa": "Apartado",
  "apartado": "Apartado",
  "apartado comfa plaza": "Salud Plaza Apartado",
  "comfa plaza": "Salud Plaza Apartado",
  "plaza": "Salud Plaza Apartado",
  "salud plaza apartado": "Salud Plaza Apartado",
  "cis comfama salud plaza apartado": "Salud Plaza Apartado",
  "cent integ de salud comfa plaza apartado": "Salud Plaza Apartado",
  "apartado especializada": "Ips Especializada Apartado-Sede Alterna",
  "ips especializada apartado": "Ips Especializada Apartado-Sede Alterna",
  "ips especializada apartado-sede alterna": "Ips Especializada Apartado-Sede Alterna",
  "ips especializada comfama apartado - se": "Ips Especializada Apartado-Sede Alterna",
  "ips especializada comfama apartado-sede": "Ips Especializada Apartado-Sede Alterna",
  "cis - comfama apa": "Apartado",
  "centro integral de salud - comfama apa": "Apartado",
  "centro integral de salud - comfama  apa": "Apartado",
  "cis apartado": "Apartado",
  "centro integral de salud apartado": "Apartado",
  "city plaza envigado": "City Plaza",
  "city plaza": "City Plaza",
  "san ignacio - ciami": "CIAMI San Ignacio",
  "ciami san ignacio": "CIAMI San Ignacio",
  "ciami bello": "CIAMI Bello",
  "ciami caldas": "CIAMI Caldas",
  "caldas - ciami": "CIAMI Caldas",
  "ciami cordoba": "CIAMI Cordoba",
  "cordoba - ciami": "CIAMI Cordoba",
  "ciami itagui": "CIAMI Itagui",
  "ciami itagüi": "CIAMI Itagui",
  "ciami molinos": "CIAMI Molinos",
  "ciami rionegro": "CIAMI Rionegro",
  "rionegro - ciami": "CIAMI Rionegro",
  "capf comfama rionegro - ciami rionegro": "CIAMI Rionegro",
  "ciami sabaneta norte": "CIAMI Sabaneta Norte",
  "sabaneta norte - ciami": "CIAMI Sabaneta Norte",
  "ciami saman": "CIAMI Saman",
  "saman - ciami": "CIAMI Saman",
  "san antonio de prado - itag": "San Antonio De Prado",
  "san antonio de prado": "San Antonio De Prado",
  "santuario los farallones": "Santuario Farallones",
  "el santuario los farallones": "Santuario Farallones",
  "santuario farallones": "Santuario Farallones",
  "santuario": "Santuario",
  "monteria - ciami": "Monteria",
  "monteria": "Monteria",
  "montería": "Monteria",
  "comfama - monteria": "Monteria",
  "comfama monteria": "Monteria",
  "cis comfama monteria": "Monteria",
  "el porvenir - rionegro": "El Porvenir",
  "el porvenir": "El Porvenir",
  "santa maria - itagui": "Santa Maria Itagui",
  "santa maria itagui": "Santa Maria Itagui",
  "la estrella central": "La Estrella Central De Servicios Sur",
  "la estrella central de serv": "La Estrella Central De Servicios Sur",
  "cis la estrella central de servicios sur": "La Estrella Central De Servicios Sur",
  "la estrella central de servicios sur": "La Estrella Central De Servicios Sur",
  "la estrella": "La Estrella",
  "la estrella parque": "La Estrella",
  "itagui sede alterna": "Itagui",
  "cis comfama itagui sede alterna": "Itagui",
  "itagui": "Itagui",
  "sabaneta sur": "Sabaneta",
  "sabaneta": "Sabaneta",
  "sabaneta norte": "Sabaneta Norte",
  "carepa": "Carepa Operativo",
  "carepa operativo": "Carepa Operativo",
  "carepa centro": "Carepa Centro",
  "carepa sede centro": "Carepa Centro",
  "comfama carepa centro": "Carepa Centro",
  "chigorodo": "Chigorodo",
  "chigorodó": "Chigorodo",
  "chigorodo centro": "Chigorodo Centro",
  "cis chigorodo - ci": "Chigorodo",
  "chigorodo - ci": "Chigorodo",
  "cis chigorodo-cent": "Chigorodo Centro",
  "chigorodo-cent": "Chigorodo Centro",
  "cis chigorodo cent": "Chigorodo Centro",
  "chigorodo cent": "Chigorodo Centro",
  "el porvenir - rionegro": "El Porvenir",
  "cis comfama el porvenir - rionegro": "El Porvenir",
  "el porvenir": "El Porvenir",
  "porvenir": "El Porvenir",
  "la ceja - comf": "La Ceja",
  "la ceja comfam": "La Ceja",
  "la ceja comf": "La Ceja",
  "la ceja": "La Ceja",
  "la ceja - ciami": "CIAMI La Ceja",
  "ciami la ceja": "CIAMI La Ceja",
  "turbo - comfama": "Turbo",
  "turbo comfama": "Turbo",
  "turbo": "Turbo",
  "girardota comf": "Girardota",
  "girardota - comf": "Girardota",
  "girardota": "Girardota",
  "sabaneta norte - pgp ortope": "Sabaneta Norte",
  "sabaneta norte - pgp ortopedia": "Sabaneta Norte",
  "caldas - pgp ortopedia": "Caldas",
  "envigado - pgp ortopedia": "Envigado",
  "el retiro": "El Retiro",
  "retiro": "El Retiro",
  "el retiro los robles": "El Retiro Los Robles",
  "la union": "La Union",
  "la unión": "La Union",
  "la union vallejuelo": "La Union Vallejuelo",
  "la unión vallejuelo": "La Union Vallejuelo",
  "2161": "Especialistas Operativo",
  "especialistas": "Especialistas",
  "especialistas operativo": "Especialistas Operativo",
  "especialistas admon": "Especialistas Admon",
  "especialistas ops": "Especialistas Ops"
};

const _sedeCache = new Map();
function normalizeSedeName(name) {
  if (!name) return "";
  const s = String(name).trim();
  if (!s) return "";
  const cached = _sedeCache.get(s);
  if (cached !== undefined) return cached;

  const sNorm = removeAccents(s).replace(/\s+/g, ' ').trim();
  if (CANONICAL_CENCOS_MAP[sNorm]) {
    const res = CANONICAL_CENCOS_MAP[sNorm];
    if (_sedeCache.size < 3000) _sedeCache.set(s, res);
    return res;
  }

  // Desprender prefijos comunes
  let stripped = sNorm;
  for (const prefix of ['cis comfama ', 'cis - comfama ', 'centro integral de salud ', 'cis ', 'comfama - ', 'comfama ']) {
    if (stripped.startsWith(prefix)) {
      stripped = stripped.substring(prefix.length).trim();
      break;
    }
  }
  // Desprender sufijos comunes (- comfama, - comf, - comfam, etc.)
  stripped = stripped.replace(/-\s*(?:comfama|comfam|comf)\b.*$/i, '').trim();
  stripped = stripped.replace(/\b(?:comfama|comfam|comf)\b.*$/i, '').trim();
  stripped = stripped.replace(/-\s*(?:pgp\s*ortope\w*|ortopedia).*$/i, '').trim();
  stripped = stripped.replace(/\s+/g, ' ').trim();

  if (CANONICAL_CENCOS_MAP[stripped]) {
    const res = CANONICAL_CENCOS_MAP[stripped];
    if (_sedeCache.size < 3000) _sedeCache.set(s, res);
    return res;
  }

  // Comprobación contra currentCisMappings personalizado si existe
  if (typeof currentCisMappings === 'object' && currentCisMappings) {
    for (const [canon, variants] of Object.entries(currentCisMappings)) {
      if (removeAccents(canon) === sNorm || removeAccents(canon) === stripped) {
        if (_sedeCache.size < 3000) _sedeCache.set(s, canon);
        return canon;
      }
      if (Array.isArray(variants)) {
        for (const v of variants) {
          const vNorm = removeAccents(String(v));
          if (vNorm === sNorm || vNorm === stripped) {
            if (_sedeCache.size < 3000) _sedeCache.set(s, canon);
            return canon;
          }
        }
      }
    }
  }

  if (_sedeCache.size < 3000) _sedeCache.set(s, s);
  return s;
}

var currentCisMappings = {};

const EXCLUDED_AUDIT_KEYWORDS = [
  "cerrada",
  "finaliz",
  "novedad",
  "atendido con otro",
  "otro profesional",
  "inasistencia",
  "reagendado",
  "reprogramada",
  "error"
];

function isResolvedAuditState(estadoFb, estadoPhc) {
  const st = estadoFb ? String(estadoFb).toLowerCase().trim() : "";
  const phcLow = estadoPhc ? String(estadoPhc).toLowerCase().trim() : "";

  // 0. Si el estado auditado corresponde explícitamente a un pendiente confirmado (En progreso, Pendiente, Confirmada o Asistida), NO se excluye
  if (phcLow === "en progreso" || phcLow === "pendiente" || phcLow === "confirmada" || phcLow.includes("asistida")) {
    if (!EXCLUDED_AUDIT_KEYWORDS.some(ex => st.includes(ex))) {
      return false;
    }
  }
  if (
    st === "sin auditar" ||
    st === "sin gestión" ||
    st === "sin gestion" ||
    st === "historia en progreso" ||
    st === "paciente confirmado sin evidencia de historia ni notas aclaratorias" ||
    st === "paciente atendido pero historia no iniciada" ||
    st === "historia pendiente por caída del sistema" ||
    st === "historia pendiente por caida del sistema"
  ) {
    return false;
  }

  // 1. Excepción explícita de auditoría: si en auditoría (estadoFb) se indicó resolución o cierre, se excluye
  if (st) {
    if (EXCLUDED_AUDIT_KEYWORDS.some(ex => st.includes(ex)) || st.includes("finaliz") || st.includes("cerrad")) {
      return true;
    }
  }
  // 2. Si el estado en PHC es un estado resuelto/cerrado, se excluye
  if (phcLow) {
    if (phcLow.includes("novedad") || phcLow.includes("reprogramad") || phcLow.includes("reagendad") || phcLow.includes("error") ||
      phcLow.includes("finalizad") || phcLow.includes("cerrad") || phcLow.includes("bloquead") || phcLow.includes("inasistencia")) {
      return true;
    }
  }
  return false;
}

function isConfirmedPendingAudit(it) {
  if (!it) return false;
  const stFb = String(it.estado_fb || "").trim();
  if (!stFb || stFb === "Sin Auditar" || stFb === "Sin Gestión") return false;
  return !isResolvedAuditState(stFb, it.estado_phc);
}

// =========================================================================
// REGLAS DE NEGOCIO: CIERRE FORZADO DE HISTORIAS
// 1. Cierre forzado por retiro de profesional: toda historia pendiente (En progreso,
//    Confirmada, Pendiente, Asistida) de un profesional Inactivo, sin importar auditoría.
// 2. Cierre forzado automático:
//    a) Toda historia AUDITADA con estado final "Pendiente" post-auditoría (NO aplica para
//       "Confirmada" ni "En progreso") con 2 o más meses de antigüedad respecto a fecha de cita.
//    b) Toda historia con estado "Asistida sin atención" con 2 o más meses de antigüedad
//       respecto a la fecha de atención, sin importar si ha tenido o no auditoría.
// =========================================================================
function computeDynamicAuditoresList(filterOpts, fbStore) {
  if (!filterOpts) return [];
  const allActive = Array.isArray(filterOpts.all_active_users) ? filterOpts.all_active_users : null;
  const pendingMap = (filterOpts.pending_ids_by_prof && typeof filterOpts.pending_ids_by_prof === "object") ? filterOpts.pending_ids_by_prof : null;
  const baseAuditores = Array.isArray(filterOpts.auditores) ? filterOpts.auditores : [];
  if (!allActive || !pendingMap) {
    return baseAuditores;
  }

  const store = fbStore || {};
  const isEntryResolved = (entryId) => {
    const parts = String(entryId || "").split("|");
    for (let i = 0; i < parts.length; i++) {
      const id = parts[i].trim();
      if (!id) continue;
      const lfb = store[id];
      if (!lfb) continue;
      if (isResolvedAuditState(lfb.estado, lfb.estado_phc)) return true;
      const stPhc = removeAccents(String(lfb.estado_phc || "").trim().toLowerCase());
      const stFb = String(lfb.estado || "").trim();
      const isAud = Boolean(stFb && stFb !== "Sin Auditar" && stFb !== "Sin Gestión");
      if (isAud && stPhc === "pendiente" && isFechaCitaMayorOIgualA2Meses(lfb.fecha_cita)) {
        return true;
      }
    }
    return false;
  };

  const audMap = new Map();
  const addIfEligible = (name) => {
    const norm = toNomPropio(name);
    if (!norm) return;
    const low = norm.toLowerCase();
    if (low === "john fredy ramirez rios") {
      audMap.set(low, norm);
      return;
    }
    const pendIds = pendingMap[low];
    if (Array.isArray(pendIds) && pendIds.length > 0) {
      for (let i = 0; i < pendIds.length; i++) {
        if (!isEntryResolved(pendIds[i])) {
          return; // Aún conserva al menos una historia pendiente activa
        }
      }
    }
    if (!audMap.has(low)) audMap.set(low, norm);
  };

  for (let i = 0; i < allActive.length; i++) addIfEligible(allActive[i]);
  for (let i = 0; i < baseAuditores.length; i++) addIfEligible(baseAuditores[i]);
  addIfEligible("John Fredy Ramirez Rios");

  return Array.from(audMap.values()).sort();
}

function getCutoffDate2MonthsAgo() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() - 2, now.getDate(), 0, 0, 0, 0);
}

function isFechaCitaMayorOIgualA2Meses(fechaStr) {
  if (!fechaStr) return false;
  const iso = parseIsoDate(fechaStr);
  if (!iso || iso.length < 10) return false;
  const parts = iso.split("-");
  if (parts.length !== 3) return false;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const d = parseInt(parts[2], 10);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return false;
  const citaDate = new Date(y, m - 1, d, 0, 0, 0, 0);
  const cutoff = getCutoffDate2MonthsAgo();
  return citaDate <= cutoff;
}

const SERVICIOS_EPOC_INGRESO_CONTROL = new Set(["70005", "70006", "71106", "75105"]);

function isEpocExcludedPending(item) {
  if (!item) return false;
  let isEpoc = false;
  const srv = String(item.servicio || item.cup || "").trim();
  if (srv && SERVICIOS_EPOC_INGRESO_CONTROL.has(srv)) {
    isEpoc = true;
  }
  if (!isEpoc && item.programa) {
    const p = removeAccents(String(item.programa)).toLowerCase().trim();
    if (p.includes("epoc") && (p.includes("ingreso") || p.includes("control"))) {
      isEpoc = true;
    }
  }
  if (!isEpoc) return false;
  const stPhc = removeAccents(String(item.estado_phc || "").toLowerCase().trim());
  return stPhc === "confirmada" || stPhc === "asistida sin atencion" || stPhc === "sin registro" || stPhc === "";
}

function getCierreForzadoEstado(item, actMap) {
  if (!item) return null;
  // Si ya tiene un estado resuelto normal por auditoría, NO es cierre forzado
  if (isResolvedAuditState(item.estado_fb, item.estado_phc)) return null;

  const mapRef = actMap || userActivoMap || {};
  const ced = String(item.cedula_profesional || item.id_profesional || "").trim();
  const prof = String(item.profesional || item.nombre_profesional || "").trim();
  let estMed = (ced && mapRef[ced]) || (prof && mapRef[prof]) || (prof && mapRef[toNomPropio(prof)]) || item.estado_medico || "";
  if (estMed && estMed !== "Activo" && estMed !== "SI") {
    return "Cierre forzado por retiro de profesional";
  }

  // Regla 2: Cierre forzado automático (>= 2 meses desde fecha de atención)
  const fCita = item.fecha || item.fecha_cita || "";
  if (isFechaCitaMayorOIgualA2Meses(fCita)) {
    const stPhc = removeAccents(String(item.estado_phc || "").trim().toLowerCase());
    // Caso 2b: Asistida sin atención con >= 2 meses, sin importar auditoría
    if (stPhc === "asistida sin atencion") {
      return "Cierre forzado automático";
    }
    // Caso 2a: Auditada con estado final "Pendiente" post-auditoría y >= 2 meses
    const stFb = String(item.estado_fb || "").trim();
    const isAud = Boolean(stFb && stFb !== "Sin Auditar" && stFb !== "Sin Gestión");
    if (isAud && stPhc === "pendiente") {
      return "Cierre forzado automático";
    }
  }
  return null;
}

function _normFbDate(d) {
  if (!d) return "";
  var s = String(d).trim().split(" ")[0];
  if (s.includes("/")) {
    var p = s.split("/");
    if (p.length === 3) {
      if (p[2].length === 4) return p[2] + "-" + p[1].padStart(2, "0") + "-" + p[0].padStart(2, "0");
      if (p[0].length === 4) return p[0] + "-" + p[1].padStart(2, "0") + "-" + p[2].padStart(2, "0");
    }
  }
  return s.slice(0, 10);
}

function _normFbTime(t) {
  if (!t) return "";
  var s = String(t).trim();
  if (s.includes(" ")) s = s.split(" ")[1];
  var p = s.split(":");
  if (p.length >= 2) return p[0].padStart(2, "0") + ":" + p[1].padStart(2, "0");
  return s;
}

function _normFbStr(s) {
  if (!s) return "";
  return String(s).trim().toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function _normFbDoc(x) {
  if (!x) return "";
  return String(x).trim().split(".")[0].replace(/\D/g, "");
}

function getFbCompositeIndex(fbStore) {
  if (!fbStore || typeof fbStore !== "object") return null;
  var keys = Object.keys(fbStore);
  if (fbStore._compCache && fbStore._compCacheSize === keys.length) {
    return fbStore._compCache;
  }
  var byProf = new Map();
  var byDoc = new Map();
  var byCed = new Map();
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (k.startsWith("_")) continue;
    var fb = fbStore[k];
    if (!fb || typeof fb !== "object") continue;
    var d = _normFbDate(fb.fecha_cita);
    var t = _normFbTime(fb.hora_cita);
    if (!d || !t) continue;
    
    var prof = _normFbStr(fb.nombre_profesional);
    if (prof) byProf.set(d + "|" + t + "|" + prof, fb);
    var doc = _normFbDoc(fb.documento || fb.identificacion);
    if (doc) byDoc.set(d + "|" + t + "|" + doc, fb);
    var ced = _normFbDoc(fb.id_profesional);
    if (ced) byCed.set(d + "|" + t + "|" + ced, fb);
  }
  var cache = { byProf: byProf, byDoc: byDoc, byCed: byCed };
  try {
    Object.defineProperty(fbStore, "_compCache", { value: cache, writable: true, configurable: true, enumerable: false });
    Object.defineProperty(fbStore, "_compCacheSize", { value: keys.length, writable: true, configurable: true, enumerable: false });
  } catch (e) {
    fbStore._compCache = cache;
    fbStore._compCacheSize = keys.length;
  }
  return cache;
}

let _fbLookupVersion = 1;
function invalidateFeedbackCache() {
  _fbLookupVersion++;
  if (localFeedbackStore) {
    delete localFeedbackStore._compCache;
    delete localFeedbackStore._compCacheSize;
  }
  if (typeof rawDashboardData !== "undefined" && rawDashboardData) {
    rawDashboardData._enrichedForFbVer = -1;
    rawDashboardData._activePendingItems = null;
  }
  if (typeof appWorker !== "undefined" && appWorker && _workerReady) {
    appWorker.postMessage({
      type: "UPDATE_FEEDBACK",
      localFbStore: localFeedbackStore
    });
  }
}

function getOrBuildApptLookup(data) {
  if (!data || !Array.isArray(data.detalle_pendientes)) return {};
  if (data._apptLookup) return data._apptLookup;
  const lookup = {};
  data.detalle_pendientes.forEach(item => {
    if (!item) return;
    if (item.id_cita) lookup[String(item.id_cita)] = item;
    if (item.id_cita_legacy) lookup[String(item.id_cita_legacy)] = item;
    if (item.orden_phc) lookup[String(item.orden_phc)] = item;
  });
  try {
    Object.defineProperty(data, "_apptLookup", { value: lookup, writable: true, configurable: true, enumerable: false });
  } catch (e) {
    data._apptLookup = lookup;
  }
  return lookup;
}

function parseAuditDate(dStr) {
  if (!dStr) return 0;
  if (dStr instanceof Date) return dStr.getTime();
  const s = String(dStr).trim();
  const t = Date.parse(s);
  if (!isNaN(t)) return t;
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) {
    const d = parseInt(m[1], 10);
    const mo = parseInt(m[2], 10) - 1;
    const y = parseInt(m[3], 10);
    const h = m[4] ? parseInt(m[4], 10) : 0;
    const mi = m[5] ? parseInt(m[5], 10) : 0;
    const sec = m[6] ? parseInt(m[6], 10) : 0;
    return new Date(y, mo, d, h, mi, sec).getTime();
  }
  return 0;
}

function getFeedbackForAppointment(item, fbStore) {
  if (!item || !fbStore) return null;
  const isLocalStore = (fbStore === localFeedbackStore);
  if (isLocalStore && item._fbMatchVer === _fbLookupVersion) {
    return item._fbMatch;
  }

  const cid = String(item.id_cita || "").trim();
  const leg = item.id_cita_legacy ? String(item.id_cita_legacy).trim() : "";
  const ord = item.orden_phc ? String(item.orden_phc).trim() : "";

  // Recolectar todos los candidatos posibles de auditoría para esta cita
  const candidateMap = new Map();
  if (cid && fbStore[cid]) candidateMap.set(cid, fbStore[cid]);
  if (leg && fbStore[leg]) candidateMap.set(leg, fbStore[leg]);
  if (ord && fbStore[ord]) candidateMap.set(ord, fbStore[ord]);

  // Reconciliación por clave compuesta natural (fecha, hora, profesional / paciente / cédula médico)
  const idx = getFbCompositeIndex(fbStore);
  if (idx) {
    if (item._compKeyProf === undefined) {
      const d = _normFbDate(item.fecha || item.fecha_atencion || item.fecha_cita);
      const t = _normFbTime(item.hora || item.hora_atencion || item.hora_cita);
      item._compKeyProf = (d && t) ? (d + "|" + t + "|" + _normFbStr(item.profesional || item.nombre_profesional)) : "";
      item._compKeyDoc = (d && t) ? (d + "|" + t + "|" + _normFbDoc(item.identificacion || item.documento)) : "";
      item._compKeyCed = (d && t) ? (d + "|" + t + "|" + _normFbDoc(item.cedula_profesional || item.id_profesional || item.cedula)) : "";
    }

    if (item._compKeyProf && idx.byProf.has(item._compKeyProf)) {
      const m = idx.byProf.get(item._compKeyProf);
      if (m && m.id_cita) candidateMap.set(String(m.id_cita), m);
    }
    if (item._compKeyDoc && idx.byDoc.has(item._compKeyDoc)) {
      const m = idx.byDoc.get(item._compKeyDoc);
      if (m && m.id_cita) candidateMap.set(String(m.id_cita), m);
    }
    if (item._compKeyCed && idx.byCed.has(item._compKeyCed)) {
      const m = idx.byCed.get(item._compKeyCed);
      if (m && m.id_cita) candidateMap.set(String(m.id_cita), m);
    }
  }

  const candidates = Array.from(candidateMap.values());
  if (candidates.length === 0) {
    if (isLocalStore) { item._fbMatch = null; item._fbMatchVer = _fbLookupVersion; }
    return null;
  }

  if (candidates.length === 1) {
    const matched = candidates[0];
    if (isLocalStore) { item._fbMatch = matched; item._fbMatchVer = _fbLookupVersion; }
    return matched;
  }

  // Si existen múltiples auditorías (re-auditorías históricas), SELECCIONAR LA MÁS RECIENTE
  let latest = candidates[0];
  let latestTime = parseAuditDate(latest.fecha_gestion);

  for (let i = 1; i < candidates.length; i++) {
    const cand = candidates[i];
    const cTime = parseAuditDate(cand.fecha_gestion);
    if (cTime > latestTime) {
      latest = cand;
      latestTime = cTime;
    } else if (cTime === latestTime) {
      // Priorizar estados resueltos si las fechas son idénticas
      const isCandResolved = isResolvedAuditState(cand.estado, cand.estado_phc);
      const isLatestResolved = isResolvedAuditState(latest.estado, latest.estado_phc);
      if (isCandResolved && !isLatestResolved) {
        latest = cand;
      }
    }
  }

  if (isLocalStore) { item._fbMatch = latest; item._fbMatchVer = _fbLookupVersion; }
  return latest;
}

const _progSanitizeCache = new Map();
function sanitizeProgramaName(prog) {
  if (!prog) return "Consulta Medicina General";
  var s = String(prog).trim();
  var cached = _progSanitizeCache.get(s);
  if (cached !== undefined) return cached;

  var res = s;
  if (s.includes("AIEPI")) {
    res = "Consulta Médica No Programada";
  } else if (/grupal.*cyd|cyd.*grupal/i.test(s) || (/grupal/i.test(s) && /(?:meses|a[ñn]os)/i.test(s)) || /control\s+(?:de\s+)?cyd\s+grupal/i.test(s) || /control\s+grupal/i.test(s)) {
    res = "Control Grupal CYD";
  } else if (
    /individual.*cyd|cyd.*individual/i.test(s) ||
    /control\s+(?:de\s+)?cyd\s+individual/i.test(s) ||
    /control\s+individual/i.test(s) ||
    (/individual/i.test(s) && /(?:meses|a[ñn]os)/i.test(s)) ||
    (/cyd/i.test(s) && /(?:meses|a[ñn]os)/i.test(s))
  ) {
    res = "Control de CYD Individual";
  } else if (/anticoagulaci[oó]n|anticoagulado/i.test(s) || s === "50937") {
    res = "Programa de Anticoagulación";
  } else if (/ingreso\s+(?:de\s+)?(?:cyd|crecimiento\s+y\s+desarrollo)/i.test(s) || s === "70001") {
    res = "Ingreso CYD";
  } else if (/morbilidad\s+materna\s+extrema/i.test(s) || s === "8903050") {
    res = "Seguimiento Morbilidad Materna Extrema";
  } else if (s === "501102") {
    res = "Consulta Médico General";
  }
  if (_progSanitizeCache.size < 1000) _progSanitizeCache.set(s, res);
  return res;
}

const PROGRAMAS_ESPECIALISTAS_SET = new Set([
  "consulta dermatologia",
  "procedimientos dermatologia",
  "procedimientos menores especialistas comfama",
  "evalucion medico dermatologica asistida",
  "evaluacion medico dermatologica asistida"
]);

const RETIRED_CARGOS = new Set(["ginecologo", "pediatra", "ortopedista", "internista", "dermatologo", "especialista"]);
const RETIRED_PROGS = new Set([
  "consulta ginecologica", "control ginecologia", "control obstetra", "ingreso obstetra",
  "consulta pediatra", "control pediatria", "control pediatra",
  "consulta programa especializado",
  "consulta medicina interna", "consulta externa especializada",
  "programa de anticoagulacion", "programa de anticoagulación",
  "consulta dermatologia", "evalucion medico dermatologica asistida", "dermatologia",
  "control grupal cyd", "ingreso programa dislipidemia", "control programa dislipidemia", "dislipidemia"
]);
const RETIRED_SERVICIOS = new Set([
  "50120", "50130", "50131", "50140", "50141", "50343", "50380", "50381",
  "839701", "14", "819101", "8902664", "50937",
  "70400", "70401",
  "70031", "70032", "70033", "70034", "70035", "70036", "70037", "70038", "70039", "70040",
  "7000390", "7000391", "7000392", "7000393", "7000394"
]);

function isEspecialistaRetirado(cargo, prog, srv, sede) {
  if (cargo) {
    const c = removeAccents(String(cargo)).toLowerCase().trim();
    if (c.includes("ginecolog") || c.includes("pediatr") || c.includes("ortoped") || c.includes("internis") || c.includes("dermatolog") || c.includes("especialist")) return true;
  }
  if (prog) {
    const p = removeAccents(String(prog)).toLowerCase().trim();
    if (RETIRED_PROGS.has(p)) return true;
    if (p.includes("ginecolog") || p.includes("obstetr") || p.includes("pediatr") || p.includes("ortoped") || p.includes("internist") || p.includes("medicina interna") || p.includes("anticoagul") || p.includes("dermatolog") || p.includes("especialist") || p.includes("dislipidemia")) return true;
    if (p.includes("grupal") && p.includes("cyd")) return true;
    if (p === "consulta programa especializado" || p === "consulta externa especializada") return true;
  }
  if (srv) {
    const s = String(srv).trim();
    if (RETIRED_SERVICIOS.has(s) || s === "50937") return true;
  }
  if (sede) {
    const sd = removeAccents(String(sede)).toLowerCase().trim();
    if (sd === "especialistas") return true;
  }
  return false;
}

function isProgramaEspecialistas(prog) {
  if (!prog) return false;
  const norm = removeAccents(prog).toLowerCase().trim();
  if (PROGRAMAS_ESPECIALISTAS_SET.has(norm)) return true;
  if (norm.includes("dermatolog") || norm.includes("especialist")) {
    return true;
  }
  return false;
}

function sanitizeRawDashboardData(data) {
  if (!data) return data;

  // Filtrar exclusión de Procedimientos Menores, Procedimientos Dermatologia y Especialistas Retirados
  if (Array.isArray(data.detalle_pendientes)) {
    data.detalle_pendientes = data.detalle_pendientes.filter(d => {
      const p = String(d.programa || "").trim().toLowerCase();
      const s = String(d.servicio || d.cup || "").trim();
      if (p.startsWith("procedimientos menores") || p.startsWith("procedimientos dermatologia") || s === "50058" || s === "500581" || s === "50043") return false;
      if (isEspecialistaRetirado(d.cargo, d.programa, s, d.sede)) return false;
      return true;
    });
  }
  if (data.combo_options && Array.isArray(data.combo_options.programas)) {
    data.combo_options.programas = data.combo_options.programas.filter(p => {
      const pl = String(p).trim().toLowerCase();
      if (pl.startsWith("procedimientos menores") || pl.startsWith("procedimientos dermatologia")) return false;
      if (isEspecialistaRetirado(null, p, null, null)) return false;
      return true;
    });
  }
  if (Array.isArray(data.medicos_pendientes)) {
    data.medicos_pendientes = data.medicos_pendientes.filter(m => {
      const pl = String(m.programa || "").trim().toLowerCase();
      if (pl.startsWith("procedimientos menores") || pl.startsWith("procedimientos dermatologia")) return false;
      if (isEspecialistaRetirado(m.cargo, m.programa, m.servicio || m.cup, m.sede)) return false;
      return true;
    });
  }

  // 1. Normalizar y pre-indexar detalle_pendientes (Pre-indexación en memoria para 60 FPS)
  if (Array.isArray(data.detalle_pendientes)) {
    data.detalle_pendientes.forEach(d => {
      if (d.programa) {
        d.programa = sanitizeProgramaName(d.programa);
      }
      if (isProgramaEspecialistas(d.programa)) {
        d.sede = "Especialistas";
      } else if (d.sede) {
        d.sede = normalizeSedeName(d.sede);
      }
      if (d.profesional && d.cedula_profesional) {
        userCedulaMap[d.profesional] = d.cedula_profesional;
        userCedulaMap[toNomPropio(d.profesional)] = d.cedula_profesional;
      }
      // Atributos normalizados precalculados una sola vez
      d._sedeNorm = removeAccents(d.sede || "");
      d._cencosNorm = removeAccents(d.cencos_medico || "No asignado");
      if (typeof d.dt_val !== 'number' || d.dt_val <= 0) {
        d.dt_val = (typeof d._dtVal === 'number' && d._dtVal > 0) ? d._dtVal : parseDateTime(d.fecha, d.hora);
      }
      d._profNorm = removeAccents(d.profesional || "");
      d._progNorm = removeAccents(d.programa || "");
      if (!d.estado_phc || d.estado_phc === "Sin Registro") {
        d.estado_phc = "Confirmada";
      }
      d._phcNorm = removeAccents(d.estado_phc);

      const dp = parseDateParts(d.fecha);
      if (dp) {
        d._dp = dp;
        d._anoStr = String(dp.ano);
        d._mesNorm = removeAccents(dp.mesName || "");
        d._mesName = dp.mesName || "";
        d._dia = dp.dia;
        d._is1Q = dp.dia <= 15;
      } else {
        d._dp = null;
        d._anoStr = "";
        d._mesNorm = "";
        d._mesName = "";
        d._dia = null;
        d._is1Q = null;
      }

      d._isoDate = parseIsoDate(d.fecha);

      const dDate = _normFbDate(d.fecha);
      const dTime = _normFbTime(d.hora);
      d._compKeyProf = (dDate && dTime) ? (dDate + "|" + dTime + "|" + _normFbStr(d.profesional)) : "";
      d._compKeyDoc = (dDate && dTime) ? (dDate + "|" + dTime + "|" + _normFbDoc(d.identificacion)) : "";
      d._compKeyCed = (dDate && dTime) ? (dDate + "|" + dTime + "|" + _normFbDoc(d.cedula_profesional)) : "";
      d._dtVal = parseDateTime(d.fecha, d.hora);
    });

    // Pre-construir lookup rápido O(1) de citas
    getOrBuildApptLookup(data);

    // Pre-normalizar demora_medicos_raw para filtrado ultra-rápido O(1)
    if (Array.isArray(data.demora_medicos_raw)) {
      data.demora_medicos_raw.forEach(r => {
        if (r._precomputed) return;
        r._isEsp = isProgramaEspecialistas(r["PROGRAMA"]);
        const effSede = r._isEsp ? "Especialistas" : normalizeSedeName(r["NOMBRE IPS"] || "");
        r._effSedeNorm = removeAccents(effSede);
        r._rawSedeNorm = removeAccents(normalizeSedeName(r["NOMBRE IPS"] || ""));
        r._profNorm = removeAccents(String(r["NOMBRE PROFESIONAL"] || "").trim());
        r._idDoc = String(r["id_medico"] || "").trim();
        r._progNorm = removeAccents(String(r["PROGRAMA"] || "").trim());
        r._anoStr = String(r["Año"] || r["Ao"] || r["A\u00f1o"] || "2026").trim();
        r._mesNorm = removeAccents(String(r["Nombre del mes"] || "").trim().toLowerCase());
        const quin = String(r["Quincena"] || "").toLowerCase();
        r._is1Q = quin.includes("1ra") || quin.includes("1") || quin.includes("primera");
        r._is2Q = quin.includes("2da") || quin.includes("2") || quin.includes("segunda");
        r._isoRange = getRecordIsoRange(r);
        r._precomputed = true;
      });
    }

    if (Array.isArray(data.demora_sedes_raw)) {
      data.demora_sedes_raw.forEach(r => {
        if (r._precomputed) return;
        r._isEsp = isProgramaEspecialistas(r["PROGRAMA"]);
        const effSede = r._isEsp ? "Especialistas" : normalizeSedeName(r["NOMBRE IPS"] || "");
        r._effSedeNorm = removeAccents(effSede);
        r._rawSedeNorm = removeAccents(normalizeSedeName(r["NOMBRE IPS"] || ""));
        r._progNorm = removeAccents(String(r["PROGRAMA"] || "").trim());
        r._anoStr = String(r["Año"] || r["Ao"] || r["A\u00f1o"] || "2026").trim();
        r._mesNorm = removeAccents(String(r["Nombre del mes"] || "").trim().toLowerCase());
        const quin = String(r["Quincena"] || "").toLowerCase();
        r._is1Q = quin.includes("1ra") || quin.includes("1") || quin.includes("primera");
        r._is2Q = quin.includes("2da") || quin.includes("2") || quin.includes("segunda");
        r._isoRange = getRecordIsoRange(r);
        r._precomputed = true;
      });
    }
  }

  // 2. Normalizar y consolidar sedes_summary
  if (Array.isArray(data.sedes_summary)) {
    const mergedMap = {};
    data.sedes_summary.forEach(s => {
      const origName = s["NOMBRE IPS"] || s.sede || "";
      const normName = normalizeSedeName(origName);
      if (!mergedMap[normName]) {
        mergedMap[normName] = {
          ...s,
          "NOMBRE IPS": normName,
          total: 0,
          asistidas: 0,
          inasistidas: 0,
          pendientes: 0,
          gestionadas: 0,
          en_progreso: 0,
          sin_auditar: 0
        };
      }
      const target = mergedMap[normName];
      target.total = (target.total || 0) + (s.total || 0);
      target.asistidas = (target.asistidas || 0) + (s.asistidas || 0);
      target.inasistidas = (target.inasistidas || 0) + (s.inasistidas || 0);
      target.pendientes = (target.pendientes || 0) + (s.pendientes || 0);
      target.gestionadas = (target.gestionadas || 0) + (s.gestionadas || 0);
      target.en_progreso = (target.en_progreso || 0) + (s.en_progreso || 0);
      target.sin_auditar = (target.sin_auditar || 0) + (s.sin_auditar || 0);
    });

    data.sedes_summary = Object.values(mergedMap).map(s => {
      const confPend = s.en_progreso != null ? s.en_progreso : (s.gestionadas || 0);
      s.en_progreso = confPend;
      s.gestionadas = confPend;
      s.sin_auditar = Math.max(0, s.pendientes - confPend);
      s.pct_gestion = s.pendientes > 0 ? (Math.round(confPend / s.pendientes * 1000) / 10) : 0;
      s.pct_pendientes = s.total > 0 ? Number(((s.pendientes / s.total) * 100).toFixed(2)) : 0;
      return s;
    });
    data.sedes_summary.sort((a, b) => (b.pendientes || 0) - (a.pendientes || 0));
  }

  // 3. Normalizar y consolidar sedes_chart
  if (Array.isArray(data.sedes_chart)) {
    const chartMap = {};
    data.sedes_chart.forEach(s => {
      const orig = s.sede || s["NOMBRE IPS"] || "";
      const norm = normalizeSedeName(orig);
      if (!chartMap[norm]) {
        chartMap[norm] = {
          ...s,
          sede: norm,
          "NOMBRE IPS": norm,
          total: 0,
          pendientes: 0
        };
      }
      const target = chartMap[norm];
      target.total = (target.total || 0) + (s.total || 0);
      target.pendientes = (target.pendientes || 0) + (s.pendientes || 0);
    });
    data.sedes_chart = Object.values(chartMap).map(s => {
      s.pct_pendientes = s.total > 0 ? Number(((s.pendientes / s.total) * 100).toFixed(2)) : (s.pct_pendientes || 0);
      return s;
    });
    data.sedes_chart.sort((a, b) => (b.pendientes || 0) - (a.pendientes || 0));
  }

  // 4. Normalizar medicos_pending y registrar cédulas
  if (Array.isArray(data.medicos_pending)) {
    data.medicos_pending.forEach(m => {
      if (m["NOMBRE IPS"]) m["NOMBRE IPS"] = normalizeSedeName(m["NOMBRE IPS"]);
      if (m.sede) m.sede = normalizeSedeName(m.sede);
      const p = m["NOMBRE PROFESIONAL"];
      const id = m.identificacion;
      if (p && id && id !== "N/A") {
        userCedulaMap[p] = id;
        userCedulaMap[toNomPropio(p)] = id;
      }
    });
  }

  // 5. Normalizar filter_options.sedes
  if (data.filter_options && Array.isArray(data.filter_options.sedes)) {
    data.filter_options.sedes = Array.from(
      new Set([...data.filter_options.sedes.map(normalizeSedeName), "Especialistas"].filter(Boolean))
    ).sort();
  }

  // 6. Normalizar filter_options.programas
  if (data.filter_options && Array.isArray(data.filter_options.programas)) {
    data.filter_options.programas = Array.from(
      new Set(data.filter_options.programas.map(sanitizeProgramaName).filter(Boolean))
    ).sort();
  }

  // 7. Normalizar y consolidar programas_chart
  if (Array.isArray(data.programas_chart)) {
    const progMap = {};
    data.programas_chart.forEach(p => {
      const pName = sanitizeProgramaName(p.PROGRAMA || p.programa || "");
      if (pName) {
        progMap[pName] = (progMap[pName] || 0) + (p.count || p.total || 0);
      }
    });
    data.programas_chart = Object.entries(progMap)
      .map(([PROGRAMA, count]) => ({ PROGRAMA, count }))
      .sort((a, b) => b.count - a.count);
  }

  return data;
}

function getFilteredSubsetExcept(items, filters, exceptKey) {
  const getFilterSet = (k) => {
    if (exceptKey === k) return null;
    const v = filters[k];
    if (!v) return null;
    if (Array.isArray(v)) {
      if (v.length === 0) return null;
      if (k === 'sede') {
        return new Set(v.map(x => removeAccents(normalizeSedeName(x))));
      }
      return new Set(v.map(x => removeAccents(x)));
    }
    if (k === 'sede') {
      return new Set([removeAccents(normalizeSedeName(v))]);
    }
    return new Set([removeAccents(v)]);
  };

  const sedeSet = getFilterSet('sede');
  const cencosSet = getFilterSet('cencos_medico');
  const profSet = getFilterSet('profesional');
  const progSet = getFilterSet('programa');
  const estadoPhcSet = getFilterSet('estado_phc');
  const anoSet = getFilterSet('ano');
  const mesSet = getFilterSet('mes');
  const diaSet = exceptKey !== 'dia' && filters.dia && (Array.isArray(filters.dia) ? filters.dia.length > 0 : true)
    ? new Set((Array.isArray(filters.dia) ? filters.dia : [filters.dia]).map(Number))
    : null;
  const quinSet = getFilterSet('quincena');

  // Pre-calcular condiciones de Quick Filters y fechas fuera del bucle de items
  const activeQFilters = (typeof currentQuickFilters !== 'undefined' && currentQuickFilters && currentQuickFilters.size > 0)
    ? currentQuickFilters
    : (currentQuickFilter && currentQuickFilter !== 'all' ? new Set(currentQuickFilter.split(',').filter(Boolean)) : new Set());

  const hasQFilters = activeQFilters.size > 0;
  const qSinAuditar = hasQFilters && activeQFilters.has('sin_auditar');
  const qAuditadas = hasQFilters && activeQFilters.has('auditadas');
  const qEnProgreso = hasQFilters && activeQFilters.has('en_progreso');
  const hasAuditFilters = qSinAuditar || qAuditadas || qEnProgreso;

  const qEspecialistas = hasQFilters && activeQFilters.has('especialistas');
  const qMedicosGenerales = hasQFilters && activeQFilters.has('medicos_generales');
  const hasProfFilters = qEspecialistas || qMedicosGenerales;

  const hasExplicitMesFilter = !userHasCustomDateFilter && filters && Array.isArray(filters.mes) && filters.mes.length > 0 && exceptKey !== 'mes';
  const hasDateRange = !hasExplicitMesFilter && filters && (filters.dateFrom || filters.dateTo);
  const filterDateFrom = filters && filters.dateFrom;
  const filterDateTo = filters && filters.dateTo;

  return items.filter(d => {
    const sNorm = d._sedeNorm !== undefined ? d._sedeNorm : removeAccents(normalizeSedeName(d.sede || ""));
    if (sedeSet && !sedeSet.has(sNorm)) return false;

    const prNorm = d._profNorm !== undefined ? d._profNorm : removeAccents(d.profesional || "");
    if (profSet && !profSet.has(prNorm)) return false;

    const pgNorm = d._progNorm !== undefined ? d._progNorm : removeAccents(d.programa || "");
    if (progSet && !progSet.has(pgNorm)) return false;

    const phcNorm = d._phcNorm !== undefined ? d._phcNorm : removeAccents((!d.estado_phc || d.estado_phc === "Sin Registro") ? "Confirmada" : d.estado_phc);
    if (estadoPhcSet && !estadoPhcSet.has(phcNorm)) return false;

    if (d._dp !== undefined) {
      if (d._dp) {
        if (anoSet && !anoSet.has(d._anoStr)) return false;
        if (mesSet && !mesSet.has(d._mesNorm)) return false;
        if (diaSet && !diaSet.has(d._dia)) return false;
        if (quinSet) {
          const matches1Q = quinSet.has("1ra quincena") && d._is1Q;
          const matches2Q = quinSet.has("2da quincena") && !d._is1Q;
          if (!matches1Q && !matches2Q) return false;
        }
      } else {
        if (anoSet || mesSet || diaSet || quinSet) return false;
      }
    } else {
      const dp = parseDateParts(d.fecha);
      if (dp) {
        if (anoSet && !anoSet.has(String(dp.ano))) return false;
        if (mesSet && !mesSet.has(removeAccents(dp.mesName))) return false;
        if (diaSet && !diaSet.has(dp.dia)) return false;
        if (quinSet) {
          const is1Q = dp.dia <= 15;
          const matches1Q = quinSet.has("1ra quincena") && is1Q;
          const matches2Q = quinSet.has("2da quincena") && !is1Q;
          if (!matches1Q && !matches2Q) return false;
        }
      } else {
        if (anoSet || mesSet || diaSet || quinSet) return false;
      }
    }

    if (hasAuditFilters) {
      const isAud = isConfirmedPendingAudit(d) || !!(getFeedbackForAppointment(d, localFeedbackStore));
      let matchAudit = false;
      if (qSinAuditar && !isAud) matchAudit = true;
      if (qAuditadas && isAud) matchAudit = true;
      if (qEnProgreso) {
        const st = String(d.estado_phc || '').toLowerCase();
        const sfb = String(d.estado_fb || '').toLowerCase();
        if (st.includes('progreso') || sfb.includes('progreso')) matchAudit = true;
      }
      if (!matchAudit) return false;
    }

    if (hasProfFilters) {
      const isEsp = isProgramaEspecialistas(d.programa) ||
                    (d.sede && d.sede.toLowerCase() === 'especialistas') ||
                    (d._sedeNorm && d._sedeNorm === 'especialistas') ||
                    (d.cargo && /dermatolog|pediatr|ginecolog|obstetr|internist|especialist/i.test(d.cargo) && !/general/i.test(d.cargo));
      let matchProf = false;
      if (qEspecialistas && isEsp) matchProf = true;
      if (qMedicosGenerales && !isEsp) matchProf = true;
      if (!matchProf) return false;
    }

    if (hasDateRange) {
      const iso = d._isoDate !== undefined ? d._isoDate : (d._isoDate = parseIsoDate(d.fecha));
      if (iso) {
        if (filterDateFrom && iso < filterDateFrom) return false;
        if (filterDateTo && iso > filterDateTo) return false;
      }
    }

    return true;
  });
}

function computeDynamicFilterOptions(allItems, filters, baseUserCedulaMap) {
  const subsetSedes = getFilteredSubsetExcept(allItems, filters, 'sede');
  const subsetProgs = getFilteredSubsetExcept(allItems, filters, 'programa');
  const subsetProfs = getFilteredSubsetExcept(allItems, filters, 'profesional');
  const subsetEstadoPhc = getFilteredSubsetExcept(allItems, filters, 'estado_phc');
  const subsetMeses = getFilteredSubsetExcept(allItems, filters, 'mes');
  const subsetDias = getFilteredSubsetExcept(allItems, filters, 'dia');
  const subsetAnos = getFilteredSubsetExcept(allItems, filters, 'ano');
  const subsetQuincena = getFilteredSubsetExcept(allItems, filters, 'quincena');

  const counts = {
    sede: {},
    cencos_medico: {},
    programa: {},
    profesional: {},
    estado_phc: {},
    mes: {},
    dia: {},
    ano: {},
    quincena: { "1ra Quincena": 0, "2da Quincena": 0 }
  };

  subsetSedes.forEach(d => {
    const s = isProgramaEspecialistas(d.programa) ? "Especialistas" : normalizeSedeName(d.sede);
    if (s) counts.sede[s] = (counts.sede[s] || 0) + 1;
  });

  subsetProgs.forEach(d => {
    const p = d.programa;
    if (p) counts.programa[p] = (counts.programa[p] || 0) + 1;
  });

  subsetProfs.forEach(d => {
    const pr = d.profesional;
    if (pr) counts.profesional[pr] = (counts.profesional[pr] || 0) + 1;
  });

  subsetEstadoPhc.forEach(d => {
    const st = (!d.estado_phc || d.estado_phc === "Sin Registro") ? "Confirmada" : d.estado_phc;
    counts.estado_phc[st] = (counts.estado_phc[st] || 0) + 1;
  });

  subsetMeses.forEach(d => {
    const m = d._mesName || (parseDateParts(d.fecha)?.mesName);
    if (m) counts.mes[m] = (counts.mes[m] || 0) + 1;
  });

  subsetDias.forEach(d => {
    const dia = d._dia !== undefined ? d._dia : (parseDateParts(d.fecha)?.dia);
    if (dia !== null && dia !== undefined) counts.dia[dia] = (counts.dia[dia] || 0) + 1;
  });

  subsetAnos.forEach(d => {
    const ano = d._anoStr || (parseDateParts(d.fecha)?.ano);
    if (ano) counts.ano[ano] = (counts.ano[ano] || 0) + 1;
  });

  subsetQuincena.forEach(d => {
    const is1Q = d._is1Q !== undefined ? d._is1Q : (parseDateParts(d.fecha)?.dia <= 15);
    if (is1Q) counts.quincena["1ra Quincena"] = (counts.quincena["1ra Quincena"] || 0) + 1;
    else counts.quincena["2da Quincena"] = (counts.quincena["2da Quincena"] || 0) + 1;
  });

  const sedes = Object.keys(counts.sede).sort();
  const programas = Object.keys(counts.programa).sort();
  const profesionales = Object.keys(counts.profesional).sort();
  const estados_phc = Object.keys(counts.estado_phc).sort();
  const meses = SPANISH_MONTH_NAMES.filter(m => counts.mes[m]);
  const dias = Object.keys(counts.dia).map(Number).sort((a, b) => a - b);
  const anos = Object.keys(counts.ano).map(Number).sort((a, b) => a - b);

  return {
    sedes,
    programas,
    profesionales,
    estados_phc: estados_phc.length > 0 ? estados_phc : ["Asistida sin atención", "Confirmada", "En progreso", "Inasistencia"],
    meses: meses.length > 0 ? meses : ["agosto"],
    dias: dias.length > 0 ? dias : Array.from({ length: 31 }, (_, i) => i + 1),
    anos: anos.length > 0 ? anos : [2026],
    quincenas: ["1ra Quincena", "2da Quincena"],
    user_cedula_map: baseUserCedulaMap || {},
    counts: counts
  };
}

// Helper: Obtener rango ISO estimado para registros agrupados por quincena/mes
function getRecordIsoRange(r) {
  const y = String(r["Año"] || r["Ao"] || r["A\u00f1o"] || "2026").trim();
  const mesName = removeAccents(String(r["Nombre del mes"] || "").trim());
  const mesIdx = SPANISH_MONTH_NAMES.indexOf(mesName);
  if (mesIdx === -1) return null;
  const m = String(mesIdx + 1).padStart(2, '0');
  const quin = String(r["Quincena"] || "").toLowerCase();

  // Último día del mes
  const lastDay = new Date(Number(y), mesIdx + 1, 0).getDate();

  if (quin.includes("1ra") || quin.includes("1")) {
    return { start: `${y}-${m}-01`, end: `${y}-${m}-15` };
  } else if (quin.includes("2da") || quin.includes("2")) {
    return { start: `${y}-${m}-16`, end: `${y}-${m}-${String(lastDay).padStart(2, '0')}` };
  } else {
    return { start: `${y}-${m}-01`, end: `${y}-${m}-${String(lastDay).padStart(2, '0')}` };
  }
}

// Helper: Cálculo y consolidación dinámica de demoras en cierre (historias pendientes vs historias totales)
function computeDemoraMetricsFromData(data, filters, activePendingItems = null) {
  if (!data) {
    return { medicos: [], sedes: [], meses: [], totales: { total_asignadas: 0, total_pendientes: 0, pct_demora: 0 } };
  }

  const rawMedicos = data.demora_medicos_raw || [];
  const rawSedes = data.demora_sedes_raw || [];

  if (!rawMedicos.length && !rawSedes.length) {
    return {
      medicos: data.demora_medicos || [],
      sedes: data.demora_sedes || [],
      meses: data.demora_meses || [],
      totales: data.demora_totales || { total_asignadas: 0, total_pendientes: 0, pct_demora: 0 }
    };
  }

  const sedeFilterList = (Array.isArray(filters?.sede) ? filters.sede : (filters?.sede ? [filters.sede] : []))
    .map(s => removeAccents(normalizeSedeName(s)))
    .filter(s => s && s !== "todas" && s !== "todos");

  const progFilterList = (Array.isArray(filters?.programa) ? filters.programa : (filters?.programa ? [filters.programa] : []))
    .map(p => removeAccents(p))
    .filter(p => p && p !== "todas" && p !== "todos");

  const profFilterList = (Array.isArray(filters?.profesional) ? filters.profesional : (filters?.profesional ? [filters.profesional] : []))
    .map(p => removeAccents(String(p).trim()))
    .filter(p => p && p !== "todas" && p !== "todos");

  const anoFilterList = (Array.isArray(filters?.ano) ? filters.ano : (filters?.ano ? [filters.ano] : []))
    .map(a => String(a).trim())
    .filter(a => a && a.toLowerCase() !== "todos");

  const mesFilterList = (Array.isArray(filters?.mes) ? filters.mes : (filters?.mes ? [filters.mes] : []))
    .map(m => removeAccents(String(m).trim().toLowerCase()))
    .filter(m => m && m !== "todos");

  const quinFilterList = (Array.isArray(filters?.quincena) ? filters.quincena : (filters?.quincena ? [filters.quincena] : []))
    .map(q => removeAccents(String(q).trim().toLowerCase()))
    .filter(q => q && q !== "todas" && q !== "todos");

  const activeQFilters = (typeof currentQuickFilters !== 'undefined' && currentQuickFilters && currentQuickFilters.size > 0)
    ? currentQuickFilters
    : (currentQuickFilter && currentQuickFilter !== 'all' ? new Set(currentQuickFilter.split(',').filter(Boolean)) : new Set());

  const dateFrom = filters?.dateFrom || "";
  const dateTo = filters?.dateTo || "";

  // Filtrar rawMedicos evaluando todas las dimensiones en sincronía ultra-rápida O(1) con Sets
  const sedeSet = sedeFilterList.length > 0 ? new Set(sedeFilterList) : null;
  const progSet = progFilterList.length > 0 ? new Set(progFilterList) : null;
  const profSet = profFilterList.length > 0 ? new Set(profFilterList) : null;
  const anoSet = anoFilterList.length > 0 ? new Set(anoFilterList) : null;
  const mesSet = mesFilterList.length > 0 ? new Set(mesFilterList) : null;
  const has1Q = quinFilterList.some(q => q.includes("1") || q.includes("primera") || q.includes("1ra"));
  const has2Q = quinFilterList.some(q => q.includes("2") || q.includes("segunda") || q.includes("2da"));
  const hasExplicitMes = !userHasCustomDateFilter && mesSet !== null;

  const filteredMedicos = rawMedicos.filter(r => {
    // 1. Filtro Profesional (Nombre o Documento de Identificación)
    if (profSet) {
      const pNorm = r._profNorm !== undefined ? r._profNorm : removeAccents(String(r["NOMBRE PROFESIONAL"] || "").trim());
      const idDoc = r._idDoc !== undefined ? r._idDoc : String(r["id_medico"] || "").trim();
      if (!profSet.has(pNorm) && (!idDoc || !profSet.has(idDoc))) return false;
    }

    // 2. Filtro Sede
    if (sedeSet) {
      const isEsp = r._isEsp !== undefined ? r._isEsp : isProgramaEspecialistas(r["PROGRAMA"]);
      const effSede = r._effSedeNorm !== undefined ? r._effSedeNorm : removeAccents(isEsp ? "Especialistas" : normalizeSedeName(r["NOMBRE IPS"] || ""));
      const rawSede = r._rawSedeNorm !== undefined ? r._rawSedeNorm : removeAccents(normalizeSedeName(r["NOMBRE IPS"] || ""));
      const matchSede = (sedeSet.has("especialistas") && isEsp) || sedeSet.has(effSede) || sedeSet.has(rawSede);
      if (!matchSede) return false;
    }

    // 3. Filtro Programa
    if (progSet) {
      const pgNorm = r._progNorm !== undefined ? r._progNorm : removeAccents(String(r["PROGRAMA"] || "").trim());
      if (!progSet.has(pgNorm)) return false;
    }

    // 4. Filtro Año
    if (anoSet) {
      const aStr = r._anoStr !== undefined ? r._anoStr : String(r["Año"] || r["Ao"] || r["A\u00f1o"] || "").trim();
      if (!anoSet.has(aStr)) return false;
    }

    // 5. Filtro Mes
    if (mesSet) {
      const mNorm = r._mesNorm !== undefined ? r._mesNorm : removeAccents(String(r["Nombre del mes"] || "").trim().toLowerCase());
      if (!mesSet.has(mNorm)) return false;
    }

    // 6. Filtro Quincena
    if (quinFilterList.length > 0) {
      const is1Q = r._is1Q !== undefined ? r._is1Q : (String(r["Quincena"] || "").toLowerCase().includes("1"));
      const is2Q = r._is2Q !== undefined ? r._is2Q : (String(r["Quincena"] || "").toLowerCase().includes("2"));
      if (!((has1Q && is1Q) || (has2Q && is2Q))) return false;
    }

    // 7. Filtro Rango de Fechas (Desde / Hasta)
    if (!hasExplicitMes && (dateFrom || dateTo)) {
      const range = r._isoRange !== undefined ? r._isoRange : getRecordIsoRange(r);
      if (range) {
        if (dateFrom && range.end < dateFrom) return false;
        if (dateTo && range.start > dateTo) return false;
      }
    }

    // 8. Filtros Rápidos (Quick Filters)
    if (activeQFilters.size > 0) {
      const isEsp = r._isEsp !== undefined ? r._isEsp : isProgramaEspecialistas(r["PROGRAMA"]);
      if (activeQFilters.has('especialistas') && !activeQFilters.has('medicos_generales') && !isEsp) return false;
      if (activeQFilters.has('medicos_generales') && !activeQFilters.has('especialistas') && isEsp) return false;
      if (activeQFilters.has('sin_auditar') && !activeQFilters.has('auditadas') && Number(r.pendientes || 0) <= 0) return false;
      if (activeQFilters.has('auditadas') && !activeQFilters.has('sin_auditar') && Number(r.cerradas || 0) <= 0) return false;
    }

    return true;
  });

  // Regla de negocio: HISTÓRICO DE REGISTROS EN PROGRESO (POR MESES, SEDES, PROFESIONALES)
  // Visualiza en porcentaje el acumulado del TOTAL de historias que quedaron con estado específico
  // "En progreso" en SQL SIN tener en cuenta los estados de auditoría vs la cantidad de historias generadas
  // (excluyendo bloqueos, gestiones, inasistencias y estados que no corresponden a elaboración de historias).

  // Agrupar Médicos
  const medMap = {};
  const cedMap = (data.filter_options && data.filter_options.user_cedula_map) || {};
  filteredMedicos.forEach(r => {
    const prof = String(r["NOMBRE PROFESIONAL"] || "Desconocido").trim();
    const isEspProg = isProgramaEspecialistas(r["PROGRAMA"]);
    const effectiveSede = isEspProg ? "Especialistas" : normalizeSedeName(r["NOMBRE IPS"] || "");
    if (!medMap[prof]) {
      medMap[prof] = {
        "NOMBRE PROFESIONAL": prof,
        "NOMBRE IPS": effectiveSede,
        total: 0,
        pendientes: 0,
        cerradas: 0,
        identificacion: r["id_medico"] || cedMap[prof] || cedMap[toNomPropio(prof)] || (typeof userCedulaMap !== "undefined" ? userCedulaMap[prof] : "") || ""
      };
    }
    medMap[prof].total += Number(r.total || 0);
    medMap[prof].pendientes += Number(r.pendientes || 0);
    medMap[prof].cerradas += Number(r.cerradas !== undefined ? r.cerradas : Math.max(0, (r.total || 0) - (r.pendientes || 0)));
  });

  const demoraMedicos = Object.values(medMap).map(m => {
    if (m.total < m.pendientes) {
      m.total = m.pendientes;
    }
    m.cerradas = Math.max(0, m.total - m.pendientes);
    const rawPct = m.total > 0 ? (Math.round((m.pendientes / m.total) * 1000) / 10) : 0;
    m.pct_demora = (m.pendientes > 0 && rawPct === 0) ? 0.1 : rawPct;
    m.pct_cerradas = m.total > 0 ? (Math.round((100.0 - m.pct_demora) * 10) / 10) : 100.0;
    return m;
  }).sort((a, b) => (b.pct_demora - a.pct_demora) || (b.pendientes - a.pendientes));

  // Agrupar Sedes dinámicamente desde filteredMedicos
  const sedesMap = {};
  filteredMedicos.forEach(r => {
    const isEspProg = isProgramaEspecialistas(r["PROGRAMA"]);
    const sName = isEspProg ? "Especialistas" : normalizeSedeName(r["NOMBRE IPS"] || "Desconocida");
    if (!sedesMap[sName]) {
      sedesMap[sName] = {
        "NOMBRE IPS": sName,
        total: 0,
        pendientes: 0,
        cerradas: 0
      };
    }
    sedesMap[sName].total += Number(r.total || 0);
    sedesMap[sName].pendientes += Number(r.pendientes || 0);
    sedesMap[sName].cerradas += Number(r.cerradas !== undefined ? r.cerradas : Math.max(0, (r.total || 0) - (r.pendientes || 0)));
  });

  const demoraSedes = Object.values(sedesMap).map(s => {
    if (s.total < s.pendientes) {
      s.total = s.pendientes;
    }
    s.cerradas = Math.max(0, s.total - s.pendientes);
    const rawPct = s.total > 0 ? (Math.round((s.pendientes / s.total) * 1000) / 10) : 0;
    s.pct_demora = (s.pendientes > 0 && rawPct === 0) ? 0.1 : rawPct;
    s.pct_cerradas = s.total > 0 ? (Math.round((100.0 - s.pct_demora) * 10) / 10) : 100.0;
    return s;
  }).sort((a, b) => (b.pct_demora - a.pct_demora) || (b.pendientes - a.pendientes));

  // Agrupar Meses dinámicamente desde filteredMedicos
  const mesOrder = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const mesesMap = {};
  filteredMedicos.forEach(r => {
    const mes = String(r["Nombre del mes"] || "").trim().toLowerCase();
    const ano = String(r["Año"] || r["Ao"] || r["A\u00f1o"] || "2026");
    const key = `${ano}_${mes}`;
    if (!mesesMap[key]) {
      mesesMap[key] = {
        "Nombre del mes": mes,
        "Año": ano,
        total: 0,
        pendientes: 0,
        cerradas: 0,
        order: mesOrder.indexOf(mes) >= 0 ? mesOrder.indexOf(mes) : 99
      };
    }
    mesesMap[key].total += Number(r.total || 0);
    mesesMap[key].pendientes += Number(r.pendientes || 0);
    mesesMap[key].cerradas += Number(r.cerradas !== undefined ? r.cerradas : Math.max(0, (r.total || 0) - (r.pendientes || 0)));
  });

  const demoraMeses = Object.values(mesesMap).filter(m => m.total > 0 || m.pendientes > 0).map(m => {
    if (m.total < m.pendientes) {
      m.total = m.pendientes;
    }
    m.cerradas = Math.max(0, m.total - m.pendientes);
    m.pct_demora = m.total > 0 ? (Math.round((m.pendientes / m.total) * 1000) / 10) : 0;
    m.pct_cerradas = m.total > 0 ? (Math.round((100.0 - m.pct_demora) * 10) / 10) : 100.0;
    return m;
  }).sort((a, b) => a.order - b.order);

  const totAsig = filteredMedicos.reduce((acc, r) => acc + Number(r.total || 0), 0);
  const totPend = filteredMedicos.reduce((acc, r) => acc + Number(r.pendientes || 0), 0);
  const totCerr = Math.max(0, totAsig - totPend);
  const pctDemoraGlob = totAsig > 0 ? (Math.round((totPend / totAsig) * 1000) / 10) : 0;
  const pctCerradasGlob = totAsig > 0 ? (Math.round((100.0 - pctDemoraGlob) * 10) / 10) : 100.0;

  return {
    medicos: demoraMedicos,
    sedes: demoraSedes,
    meses: demoraMeses,
    totales: {
      total_asignadas: totAsig,
      total_pendientes: totPend,
      total_cerradas: totCerr,
      pct_demora: pctDemoraGlob,
      pct_cerradas: pctCerradasGlob
    }
  };
}

function computeAvanceAuditoriasMetrics(allItemsUnfiltered, localFbStore, filters) {
  const allFb = Object.values(localFbStore || {});
  const apptLookup = (rawDashboardData && rawDashboardData._apptLookup) ? rawDashboardData._apptLookup : getOrBuildApptLookup(rawDashboardData || { detalle_pendientes: allItemsUnfiltered });

  const activeQFilters = (typeof currentQuickFilters !== 'undefined' && currentQuickFilters && currentQuickFilters.size > 0)
    ? currentQuickFilters
    : (currentQuickFilter && currentQuickFilter !== 'all' ? new Set(currentQuickFilter.split(',').filter(Boolean)) : new Set());

  // Pre-procesar conjuntos de filtros activos en Sets O(1)
  const sedeFilterList = (Array.isArray(filters.sede) ? filters.sede : (filters.sede ? [filters.sede] : []))
    .map(s => removeAccents(normalizeSedeName(s)))
    .filter(s => s && s !== "todas" && s !== "todos");
  const sedeSet = sedeFilterList.length > 0 ? new Set(sedeFilterList) : null;

  const progFilterList = (Array.isArray(filters.programa) ? filters.programa : (filters.programa ? [filters.programa] : []))
    .map(p => removeAccents(p))
    .filter(p => p && p !== "todas" && p !== "todos");
  const progSet = progFilterList.length > 0 ? new Set(progFilterList) : null;

  const profFilterList = (Array.isArray(filters.profesional) ? filters.profesional : (filters.profesional ? [filters.profesional] : []))
    .map(p => removeAccents(String(p).trim()))
    .filter(p => p && p !== "todas" && p !== "todos");
  const profSet = profFilterList.length > 0 ? new Set(profFilterList) : null;

  const estadoPhcFilterList = (Array.isArray(filters.estado_phc) ? filters.estado_phc : (filters.estado_phc ? [filters.estado_phc] : []))
    .map(e => removeAccents(String(e).trim()))
    .filter(e => e && e !== "todas" && e !== "todos");
  const estadoPhcSet = estadoPhcFilterList.length > 0 ? new Set(estadoPhcFilterList) : null;

  const anoFilterList = (Array.isArray(filters.ano) ? filters.ano : (filters.ano ? [filters.ano] : []))
    .map(a => String(a).trim())
    .filter(a => a && a.toLowerCase() !== "todos");
  const anoSet = anoFilterList.length > 0 ? new Set(anoFilterList) : null;

  const mesFilterList = (Array.isArray(filters.mes) ? filters.mes : (filters.mes ? [filters.mes] : []))
    .map(m => removeAccents(String(m).trim().toLowerCase()))
    .filter(m => m && m !== "todas" && m !== "todos");
  const mesSet = mesFilterList.length > 0 ? new Set(mesFilterList) : null;

  const diaFilterList = (Array.isArray(filters.dia) ? filters.dia : (filters.dia ? [filters.dia] : []))
    .map(d => parseInt(d, 10))
    .filter(d => !isNaN(d));
  const diaSet = diaFilterList.length > 0 ? new Set(diaFilterList) : null;

  const quinFilterList = (Array.isArray(filters.quincena) ? filters.quincena : (filters.quincena ? [filters.quincena] : []))
    .map(q => removeAccents(String(q).trim().toLowerCase()))
    .filter(q => q && q !== "todas" && q !== "todos");
  const has1Q = quinFilterList.some(q => q.includes("1ra") || q.includes("primera") || q.includes("1"));
  const has2Q = quinFilterList.some(q => q.includes("2da") || q.includes("segunda") || q.includes("2"));

  const hasExplicitMes = !userHasCustomDateFilter && mesSet !== null;
  const hasDateRange = !hasExplicitMes && (filters.dateFrom || filters.dateTo);

  const monthsMap = {};
  const sedesMap = {};
  const auditedCidSet = new Set();

  // 1. Acumular Auditorías Realizadas (Auditadas / Gestionadas) con memoización O(1)
  const totalFb = allFb.length;
  for (let i = 0; i < totalFb; i++) {
    const fb = allFb[i];
    if (!fb || !fb.id_cita) continue;
    const cid = String(fb.id_cita);
    const aud = String(fb.auditor || "").trim();
    if (cid.startsWith("test_") || cid.startsWith("TEST_") || aud === "Test Runner" || aud.toLowerCase().includes("prueba")) {
      continue;
    }

    if (!fb._precomputed) {
      const appt = apptLookup[cid] || (fb.orden_phc && apptLookup[String(fb.orden_phc)]) || null;
      const prog = fb.programa || (appt ? appt.programa : "");
      const cargo = fb.cargo || (appt ? appt.cargo : "");
      const srv = fb.servicio || fb.cup || (appt ? (appt.servicio || appt.cup) : "");
      const isEsp = isProgramaEspecialistas(prog);
      const sede = isEsp ? "Especialistas" : (fb.sede || (appt ? appt.sede : "Desconocida"));
      const prof = fb.nombre_profesional || (appt ? appt.profesional : "");
      const doc = fb.id_profesional || (appt ? (appt.cedula_profesional || appt.id_profesional) : "");
      const phc = fb.estado_phc || (appt ? appt.estado_phc : "") || "Confirmada";
      const fechaAtencion = fb.fecha_cita || (appt ? (appt.fecha || appt.fecha_cita) : "") || fb.fecha_gestion || "";
      const dp = parseDateParts(fechaAtencion);

      fb._cargo = cargo;
      fb._srv = srv;
      fb._isEsp = isEsp;
      fb._sedeNorm = removeAccents(normalizeSedeName(isEsp ? "Especialistas" : sede));
      fb._progNorm = removeAccents(sanitizeProgramaName(prog));
      fb._profNorm = removeAccents(String(prof || "").trim());
      fb._doc = String(doc || "").trim();
      fb._phcNorm = removeAccents(String(phc || "").trim());
      fb._isoDate = parseIsoDate(fechaAtencion);
      fb._dp = dp;
      fb._anoStr = dp ? String(dp.ano) : "";
      fb._mesNorm = dp ? removeAccents(String(dp.mesName || "").toLowerCase()) : "";
      fb._mesName = dp ? dp.mesName : "desconocido";
      fb._mesIdx = dp && dp.mesNum ? (dp.mesNum - 1) : 99;
      fb._dia = dp ? dp.dia : null;
      fb._is1Q = dp ? (dp.dia <= 15) : false;
      fb._sName = isEsp ? "Especialistas" : (normalizeSedeName(sede) || "Desconocida");
      fb._precomputed = true;
    }

    // Validación O(1) de filtros
    if (isEspecialistaRetirado(fb._cargo, fb._progNorm, fb._srv, fb._sName)) continue;
    if (fb._sName === "Especialistas" || fb._isEsp) continue;
    if (sedeSet && !((sedeSet.has("especialistas") && fb._isEsp) || sedeSet.has(fb._sedeNorm))) continue;
    if (activeQFilters.size > 0) {
      if (activeQFilters.has('especialistas') && !activeQFilters.has('medicos_generales') && !fb._isEsp) continue;
      if (activeQFilters.has('medicos_generales') && !activeQFilters.has('especialistas') && fb._isEsp) continue;
    }
    if (progSet && !progSet.has(fb._progNorm)) continue;
    if (profSet && !profSet.has(fb._profNorm) && (!fb._doc || !profSet.has(fb._doc))) continue;
    if (estadoPhcSet && !estadoPhcSet.has(fb._phcNorm)) continue;
    if (hasDateRange && fb._isoDate) {
      if (filters.dateFrom && fb._isoDate < filters.dateFrom) continue;
      if (filters.dateTo && fb._isoDate > filters.dateTo) continue;
    }
    if (anoSet && !anoSet.has(fb._anoStr)) continue;
    if (mesSet && !mesSet.has(fb._mesNorm)) continue;
    if (diaSet && (fb._dia === null || !diaSet.has(fb._dia))) continue;
    if (quinFilterList.length > 0 && !((has1Q && fb._is1Q) || (has2Q && !fb._is1Q))) continue;

    auditedCidSet.add(cid);
    if (fb.orden_phc) auditedCidSet.add(String(fb.orden_phc));
    const appt = apptLookup[cid] || (fb.orden_phc && apptLookup[String(fb.orden_phc)]) || null;
    if (appt && appt.id_cita) auditedCidSet.add(String(appt.id_cita));
    if (appt && appt.id_cita_legacy) auditedCidSet.add(String(appt.id_cita_legacy));
    if (appt && appt.orden_phc) auditedCidSet.add(String(appt.orden_phc));

    const sName = fb._sName;
    if (!sedesMap[sName]) {
      sedesMap[sName] = { "NOMBRE IPS": sName, sede: sName, gestionadas: 0, sin_auditar: 0, pendientes: 0, total: 0, pct_gestion: 0 };
    }
    sedesMap[sName].gestionadas++;

    const monthName = fb._mesName;
    const monthIdx = fb._mesIdx;
    if (!monthsMap[monthName]) {
      monthsMap[monthName] = { "Nombre del mes": monthName, gestionadas: 0, sin_auditar: 0, pendientes: 0, total: 0, order: monthIdx };
    }
    monthsMap[monthName].gestionadas++;
  }

  // 2. Acumular Historias Pendientes Sin Auditar evaluadas en O(1) con atributos precalculados
  if (Array.isArray(allItemsUnfiltered)) {
    const totalItems = allItemsUnfiltered.length;
    for (let i = 0; i < totalItems; i++) {
      const it = allItemsUnfiltered[i];
      if (!it) continue;
      const cid = String(it.id_cita || "");
      const legId = it.id_cita_legacy ? String(it.id_cita_legacy) : "";
      const ordId = it.orden_phc ? String(it.orden_phc) : "";
      if (auditedCidSet.has(cid) || (legId && auditedCidSet.has(legId)) || (ordId && auditedCidSet.has(ordId))) continue;

      const stFb = it.estado_fb || "";
      if (stFb && stFb !== "Sin Auditar" && stFb !== "Sin Gestión") continue;

      if (isEspecialistaRetirado(it.cargo, it.programa, it.servicio || it.cup, it.sede)) continue;
      if (isEpocExcludedPending(it)) continue;
      const isEsp = isProgramaEspecialistas(it.programa);
      if (it.sede === "Especialistas" || isEsp) continue;
      if (getCierreForzadoEstado(it, userActivoMap)) continue;
      if (sedeSet && !((sedeSet.has("especialistas") && (isEsp || it.sede === "Especialistas")) || sedeSet.has(it._sedeNorm))) continue;
      if (activeQFilters.size > 0) {
        if (activeQFilters.has('especialistas') && !activeQFilters.has('medicos_generales') && !isEsp) continue;
        if (activeQFilters.has('medicos_generales') && !activeQFilters.has('especialistas') && isEsp) continue;
      }
      if (progSet && !progSet.has(it._progNorm)) continue;
      const doc = it.cedula_profesional || it.id_profesional || "";
      if (profSet && !profSet.has(it._profNorm) && (!doc || !profSet.has(String(doc).trim()))) continue;
      if (estadoPhcSet && !estadoPhcSet.has(it._phcNorm)) continue;
      if (hasDateRange && it._isoDate) {
        if (filters.dateFrom && it._isoDate < filters.dateFrom) continue;
        if (filters.dateTo && it._isoDate > filters.dateTo) continue;
      }
      if (anoSet && !anoSet.has(it._anoStr)) continue;
      if (mesSet && !mesSet.has(it._mesNorm)) continue;
      if (diaSet && (it._dia === null || !diaSet.has(it._dia))) continue;
      if (quinFilterList.length > 0 && !((has1Q && it._is1Q) || (has2Q && !it._is1Q))) continue;

      const sName = isEsp ? "Especialistas" : (normalizeSedeName(it.sede) || "Desconocida");
      if (!sedesMap[sName]) {
        sedesMap[sName] = { "NOMBRE IPS": sName, sede: sName, gestionadas: 0, sin_auditar: 0, pendientes: 0, total: 0, pct_gestion: 0 };
      }
      sedesMap[sName].sin_auditar++;

      const monthName = it._mesName || "desconocido";
      const monthIdx = it._dp && it._dp.mesNum ? (it._dp.mesNum - 1) : 99;
      if (!monthsMap[monthName]) {
        monthsMap[monthName] = { "Nombre del mes": monthName, gestionadas: 0, sin_auditar: 0, pendientes: 0, total: 0, order: monthIdx };
      }
      monthsMap[monthName].sin_auditar++;
    }
  }

  // 3. Formatear y ordenar resultados
  const SPANISH_MONTH_ORDER = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const avanceMeses = Object.values(monthsMap).map(m => {
    m.total = m.gestionadas + m.sin_auditar;
    m.pendientes = m.total;
    m.pct_gestion = m.total > 0 ? (Math.round((m.gestionadas / m.total) * 1000) / 10) : 0;
    return m;
  }).sort((a, b) => {
    const idxA = SPANISH_MONTH_ORDER.indexOf(a["Nombre del mes"].toLowerCase());
    const idxB = SPANISH_MONTH_ORDER.indexOf(b["Nombre del mes"].toLowerCase());
    return (idxA >= 0 ? idxA : 99) - (idxB >= 0 ? idxB : 99);
  });

  const avanceSedes = Object.values(sedesMap).map(s => {
    s.total = s.gestionadas + s.sin_auditar;
    s.pendientes = s.total;
    s.pct_gestion = s.total > 0 ? (Math.round((s.gestionadas / s.total) * 1000) / 10) : 0;
    return s;
  }).filter(s => s.total > 0).sort((a, b) => {
    const diffPct = (b.pct_gestion || 0) - (a.pct_gestion || 0);
    if (Math.abs(diffPct) > 0.0001) return diffPct;
    const diffAud = (b.gestionadas || 0) - (a.gestionadas || 0);
    if (diffAud !== 0) return diffAud;
    return (b.total || 0) - (a.total || 0);
  });

  return {
    meses: avanceMeses,
    sedes: avanceSedes
  };
}

function applyClientFiltersToData(data, filters) {
  if (!data || !filters) return data;

  const allItemsUnfiltered = data.detalle_pendientes || [];

  // Sanitizar nombres de programas y combinar auditorías guardadas en esta sesión/navegador
  if (data._enrichedForFbVer !== _fbLookupVersion) {
    allItemsUnfiltered.forEach(item => {
      if (item.programa) {
        item.programa = sanitizeProgramaName(item.programa);
      }
      const lfb = getFeedbackForAppointment(item, localFeedbackStore);
      if (lfb) {
        item.estado_fb = lfb.estado;
        if (!isResolvedAuditState(lfb.estado, lfb.estado_phc)) {
          const auditedPhc = String(lfb.estado_phc || "").trim();
          if (auditedPhc.toLowerCase() === "en progreso" || String(lfb.estado || "").toLowerCase().includes("progreso")) {
            item.estado_phc = "En progreso";
          } else {
            item.estado_phc = "Pendiente";
          }
        } else if (lfb.estado_phc) {
          item.estado_phc = lfb.estado_phc;
        }
        if (lfb.nota_aclaratoria) item.nota_aclaratoria = lfb.nota_aclaratoria;
        if (lfb.observacion) item.observacion_fb = lfb.observacion;
        if (lfb.auditor) item.auditor_fb = lfb.auditor;
        if (lfb.fecha_gestion) item.fecha_fb = lfb.fecha_gestion;
        if (lfb.historial) item.historial = lfb.historial;
      } else if (isConfirmedPendingAudit(item)) {
        const fbStr = String(item.estado_fb || "").toLowerCase();
        const phcStr = String(item.estado_phc || "").toLowerCase();
        item.estado_phc = (fbStr.includes("progreso") || phcStr.includes("progreso")) ? "En progreso" : "Pendiente";
      }
      if (!item.estado_phc || item.estado_phc === "Sin Registro") {
        item.estado_phc = "Confirmada";
        item._phcNorm = "confirmada";
      } else {
        item._phcNorm = removeAccents(item.estado_phc);
      }
    });
    const actMapEnrich = (data && data.filter_options && data.filter_options.user_activo_map) || userActivoMap || {};
    data._enrichedForFbVer = _fbLookupVersion;
    const activeList = [];
    const dynForcedList = [];
    for (let i = 0; i < allItemsUnfiltered.length; i++) {
      const it = allItemsUnfiltered[i];
      if (!it) continue;
      if (isResolvedAuditState(it.estado_fb, it.estado_phc)) continue;
      if (isEpocExcludedPending(it)) continue;
      const cfEst = getCierreForzadoEstado(it, actMapEnrich);
      if (cfEst) {
        const dp = it._dp || parseDateParts(it.fecha);
        dynForcedList.push({
          id_cita: String(it.id_cita || ""),
          id_cita_legacy: it.id_cita_legacy ? String(it.id_cita_legacy) : "",
          fecha: it.fecha || "",
          sede: it.sede || "",
          cencos_medico: it.cencos_medico || "No asignado",
          programa: it.programa || "",
          profesional: it.profesional || "",
          cedula_profesional: it.cedula_profesional || "",
          ano: it._anoStr || (dp ? String(dp.ano) : String(it.ano || "")),
          mes: it._mesName || (dp ? dp.mesName : ""),
          dia: it._dia !== undefined ? it._dia : (dp ? dp.dia : 1),
          quincena: it._is1Q === true ? "1ra Quincena" : (it._is1Q === false ? "2da Quincena" : ""),
          estado_origen: it.estado_phc || "Confirmada",
          estado_cierre: cfEst,
          auditada: Boolean(it.estado_fb && it.estado_fb !== "Sin Auditar" && it.estado_fb !== "Sin Gestión")
        });
      } else {
        activeList.push(it);
      }
    }
    data._activePendingItems = activeList;
    data._dynamicForcedItems = dynForcedList;
  }

  // Excluir de los indicadores, gráficos y tablas de pendientes aquellas citas resueltas o con cierre forzado
  const activePendingItems = data._activePendingItems || allItemsUnfiltered.filter(item => !isResolvedAuditState(item.estado_fb, item.estado_phc) && !getCierreForzadoEstado(item, userActivoMap));

  // --- MOTOR DE FILTRADO Y CONTEO POR FACETAS EN 1 SOLA PASADA O(N) ---
  const getFilterSet = (k) => {
    const v = filters[k];
    if (!v) return null;
    if (Array.isArray(v)) {
      if (v.length === 0) return null;
      if (k === 'sede') return new Set(v.map(x => removeAccents(normalizeSedeName(x))));
      return new Set(v.map(x => removeAccents(String(x))));
    }
    if (k === 'sede') return new Set([removeAccents(normalizeSedeName(v))]);
    return new Set([removeAccents(String(v))]);
  };

  const sedeSet = getFilterSet('sede');
  const cencosSet = getFilterSet('cencos_medico');
  const profSet = getFilterSet('profesional');
  const progSet = getFilterSet('programa');
  const estadoPhcSet = getFilterSet('estado_phc');
  const anoSet = getFilterSet('ano');
  const mesSet = getFilterSet('mes');
  const diaSet = filters.dia && (Array.isArray(filters.dia) ? filters.dia.length > 0 : true)
    ? new Set((Array.isArray(filters.dia) ? filters.dia : [filters.dia]).map(Number))
    : null;
  const quinSet = getFilterSet('quincena');

  const activeQFilters = (typeof currentQuickFilters !== 'undefined' && currentQuickFilters && currentQuickFilters.size > 0)
    ? currentQuickFilters
    : (currentQuickFilter && currentQuickFilter !== 'all' ? new Set(currentQuickFilter.split(',').filter(Boolean)) : new Set());

  const hasQFilters = activeQFilters.size > 0;
  const qSinAuditar = hasQFilters && activeQFilters.has('sin_auditar');
  const qAuditadas = hasQFilters && activeQFilters.has('auditadas');
  const qEnProgreso = hasQFilters && activeQFilters.has('en_progreso');
  const qEspecialistas = hasQFilters && activeQFilters.has('especialistas');
  const qMedicosGenerales = hasQFilters && activeQFilters.has('medicos_generales');

  const hasExplicitMesFilter = !userHasCustomDateFilter && filters && Array.isArray(filters.mes) && filters.mes.length > 0;
  const hasDateRange = !hasExplicitMesFilter && filters && (filters.dateFrom || filters.dateTo);
  const filterDateFrom = filters && filters.dateFrom;
  const filterDateTo = filters && filters.dateTo;

  const counts = {
    sede: {},
    cencos_medico: {},
    programa: {},
    profesional: {},
    estado_phc: {},
    mes: {},
    dia: {},
    ano: {},
    quincena: { "1ra Quincena": 0, "2da Quincena": 0 }
  };

  const items = [];
  const sedesMap = {};
  const medicosMap = {};
  const progsMap = {};
  const treeMap = {};
  let totalGest = 0;
  let totalProg = 0;

  const cedMap = (data && data.filter_options && data.filter_options.user_cedula_map) || userCedulaMap || {};

  const totalActive = activePendingItems.length;
  for (let i = 0; i < totalActive; i++) {
    const d = activePendingItems[i];
    if (d._sedeNorm === undefined) {
      d._sedeNorm = removeAccents(d.sede || "");
      d._profNorm = removeAccents(d.profesional || "");
      d._progNorm = removeAccents(d.programa || "");
      d._phcNorm = removeAccents((!d.estado_phc || d.estado_phc === "Sin Registro") ? "confirmada" : d.estado_phc);
      const dp = parseDateParts(d.fecha);
      if (dp) {
        d._dp = dp;
        d._anoStr = String(dp.ano);
        d._mesNorm = removeAccents(dp.mesName || "");
        d._mesName = dp.mesName || "";
        d._dia = dp.dia;
        d._is1Q = dp.dia <= 15;
      } else {
        d._dp = null;
        d._anoStr = "";
        d._mesNorm = "";
        d._mesName = "";
        d._dia = null;
        d._is1Q = false;
      }
      d._isoDate = parseIsoDate(d.fecha);
    }

    // Filtros de fecha y Quick Filters
    if (hasDateRange && d._isoDate) {
      if (filterDateFrom && d._isoDate < filterDateFrom) continue;
      if (filterDateTo && d._isoDate > filterDateTo) continue;
    }

    if (hasQFilters) {
      const isAud = d.estado_fb && d.estado_fb !== "Sin Auditar" && d.estado_fb !== "Sin Gestión";
      if (qSinAuditar && isAud) continue;
      if (qAuditadas && !isAud) continue;
      if (qEnProgreso) {
        const phcLower = d._phcNorm;
        if (!phcLower.includes("progreso") && !(d.estado_fb && d.estado_fb.toLowerCase().includes("progreso"))) continue;
      }
      const isEsp = isProgramaEspecialistas(d.programa) ||
                    (d.sede && d.sede.toLowerCase() === 'especialistas') ||
                    (d._sedeNorm && d._sedeNorm === 'especialistas') ||
                    (d.cargo && /dermatolog|pediatr|ginecolog|obstetr|internist|especialist/i.test(d.cargo) && !/general/i.test(d.cargo));
      if (qEspecialistas && !isEsp) continue;
      if (qMedicosGenerales && isEsp) continue;
    }

    // Match booleano por faceta
    const mSede = !sedeSet || sedeSet.has(d._sedeNorm);
    const mCencos = !cencosSet || cencosSet.has(d._cencosNorm !== undefined ? d._cencosNorm : removeAccents(d.cencos_medico || "No asignado"));
    const mProf = !profSet || profSet.has(d._profNorm);
    const mProg = !progSet || progSet.has(d._progNorm);
    const mPhc = !estadoPhcSet || estadoPhcSet.has(d._phcNorm);
    const mAno = !anoSet || (d._anoStr && anoSet.has(d._anoStr));
    const mMes = !mesSet || (d._mesNorm && mesSet.has(d._mesNorm));
    const mDia = !diaSet || (d._dia !== null && diaSet.has(d._dia));
    const mQuin = !quinSet || (quinSet.has("1ra quincena") && d._is1Q) || (quinSet.has("2da quincena") && !d._is1Q);

    // Conteo por faceta (match de todas las demas excepto la evaluada)
    if (mCencos && mProf && mProg && mPhc && mAno && mMes && mDia && mQuin) {
      const s = isProgramaEspecialistas(d.programa) ? "Especialistas" : normalizeSedeName(d.sede);
      if (s) counts.sede[s] = (counts.sede[s] || 0) + 1;
    }
    if (mSede && mProf && mProg && mPhc && mAno && mMes && mDia && mQuin) {
      const c = d.cencos_medico || "No asignado";
      if (c) counts.cencos_medico[c] = (counts.cencos_medico[c] || 0) + 1;
    }
    if (mSede && mCencos && mProf && mPhc && mAno && mMes && mDia && mQuin) {
      const p = d.programa;
      if (p) counts.programa[p] = (counts.programa[p] || 0) + 1;
    }
    if (mSede && mCencos && mProg && mPhc && mAno && mMes && mDia && mQuin) {
      const pr = d.profesional;
      if (pr) counts.profesional[pr] = (counts.profesional[pr] || 0) + 1;
    }
    if (mSede && mCencos && mProf && mProg && mAno && mMes && mDia && mQuin) {
      const st = (!d.estado_phc || d.estado_phc === "Sin Registro") ? "Confirmada" : d.estado_phc;
      counts.estado_phc[st] = (counts.estado_phc[st] || 0) + 1;
    }
    if (mSede && mCencos && mProf && mProg && mPhc && mAno && mDia && mQuin) {
      const m = d._mesName;
      if (m) counts.mes[m] = (counts.mes[m] || 0) + 1;
    }
    if (mSede && mCencos && mProf && mProg && mPhc && mAno && mMes && mQuin) {
      const dia = d._dia;
      if (dia !== null && dia !== undefined) counts.dia[dia] = (counts.dia[dia] || 0) + 1;
    }
    if (mSede && mCencos && mProf && mProg && mPhc && mMes && mDia && mQuin) {
      const a = d._anoStr;
      if (a) counts.ano[a] = (counts.ano[a] || 0) + 1;
    }
    if (mSede && mCencos && mProf && mProg && mPhc && mAno && mMes && mDia) {
      if (d._is1Q) counts.quincena["1ra Quincena"] = (counts.quincena["1ra Quincena"] || 0) + 1;
      else if (d._is1Q === false) counts.quincena["2da Quincena"] = (counts.quincena["2da Quincena"] || 0) + 1;
    }

    // SI CUMPLE LA TOTALIDAD DE LOS FILTROS SELECCIONADOS
    if (mSede && mCencos && mProf && mProg && mPhc && mAno && mMes && mDia && mQuin) {
      items.push(d);

      const sName = isProgramaEspecialistas(d.programa) ? "Especialistas" : (normalizeSedeName(d.sede) || "Desconocida");
      const isProg = isConfirmedPendingAudit(d);
      if (!sedesMap[sName]) {
        sedesMap[sName] = { "NOMBRE IPS": sName, pendientes: 0, gestionadas: 0, en_progreso: 0, sin_auditar: 0, pct_gestion: 0 };
      }
      sedesMap[sName].pendientes += 1;
      if (isProg) {
        sedesMap[sName].gestionadas += 1;
        sedesMap[sName].en_progreso += 1;
        totalGest += 1;
        totalProg += 1;
      }

      const pName = d.profesional || "Desconocido";
      if (!medicosMap[pName]) {
        const docCedula = cedMap[pName] || cedMap[toNomPropio(pName)] || d.cedula_profesional || "";
        medicosMap[pName] = {
          "NOMBRE PROFESIONAL": pName,
          identificacion: docCedula,
          "NOMBRE IPS": sName,
          _sedesCount: {},
          pendientes: 0,
          pct_pendientes: 0
        };
      }
      medicosMap[pName].pendientes += 1;
      if (sName) {
        medicosMap[pName]._sedesCount[sName] = (medicosMap[pName]._sedesCount[sName] || 0) + 1;
      }

      const prg = d.programa || "Sin Programa";
      progsMap[prg] = (progsMap[prg] || 0) + 1;

      if (d._dp) {
        const monthName = d._mesName || "desconocido";
        const monthIdx = d._dp.mesNum - 1;
        if (!treeMap[monthName]) {
          treeMap[monthName] = { mes: monthName, total_pendientes: 0, gestionadas: 0, diasMap: {}, order: monthIdx };
        }
        treeMap[monthName].total_pendientes += 1;
        if (isProg) treeMap[monthName].gestionadas += 1;
        if (!treeMap[monthName].diasMap[d._dia]) {
          treeMap[monthName].diasMap[d._dia] = { fecha_fmt: d.fecha, dia_num: d._dia, pendientes: 0, gestionadas: 0 };
        }
        treeMap[monthName].diasMap[d._dia].pendientes += 1;
        if (isProg) treeMap[monthName].diasMap[d._dia].gestionadas += 1;
      }
    }
  }

  const dynamicFilterOptions = {
    sedes: Object.keys(counts.sede).sort(),
    cencos_medicos: Object.keys(counts.cencos_medico).sort(),
    programas: Object.keys(counts.programa).sort(),
    profesionales: Object.keys(counts.profesional).sort(),
    estados_phc: Object.keys(counts.estado_phc).sort(),
    meses: SPANISH_MONTH_NAMES.filter(m => counts.mes[m]),
    dias: Object.keys(counts.dia).map(Number).sort((a, b) => a - b),
    anos: Object.keys(counts.ano).map(Number).sort((a, b) => a - b),
    quincenas: ["1ra Quincena", "2da Quincena"],
    counts: counts,
    user_cedula_map: data.filter_options ? data.filter_options.user_cedula_map : {},
    user_activo_map: data.filter_options ? data.filter_options.user_activo_map : {},
    all_active_users: data.filter_options ? data.filter_options.all_active_users : undefined,
    pending_ids_by_prof: data.filter_options ? data.filter_options.pending_ids_by_prof : undefined
  };
  dynamicFilterOptions.auditores = computeDynamicAuditoresList(data.filter_options, localFeedbackStore);

  const totalPend = items.length;
  const totalSin = Math.max(0, totalPend - totalProg);
  const pctCob = totalPend > 0 ? (Math.round(totalProg / totalPend * 1000) / 10) : 0;

  const sedesSummary = Object.values(sedesMap).map(s => {
    s.sin_auditar = Math.max(0, s.pendientes - s.en_progreso);
    s.pct_gestion = s.pendientes > 0 ? (Math.round(s.en_progreso / s.pendientes * 1000) / 10) : 0;
    return s;
  }).sort((a, b) => b.pendientes - a.pendientes);

  const sedesChart = sedesSummary.map(s => ({ ...s, sede: s["NOMBRE IPS"] }));

  const medicosPending = Object.values(medicosMap).map(m => {
    const entries = Object.entries(m._sedesCount || {});
    if (entries.length > 0) {
      entries.sort((a, b) => b[1] - a[1]);
      m["NOMBRE IPS"] = entries[0][0];
    }
    delete m._sedesCount;
    return m;
  }).sort((a, b) => b.pendientes - a.pendientes);

  const programasChart = Object.entries(progsMap)
    .map(([PROGRAMA, count]) => ({ PROGRAMA, count }))
    .sort((a, b) => b.count - a.count);

  const fechasTree = Object.values(treeMap)
    .sort((a, b) => a.order - b.order)
    .map(mObj => {
      const diasList = Object.values(mObj.diasMap).sort((a, b) => a.dia_num - b.dia_num);
      return {
        mes: mObj.mes,
        total_pendientes: mObj.total_pendientes,
        gestionadas: mObj.gestionadas || 0,
        sin_auditar: Math.max(0, mObj.total_pendientes - (mObj.gestionadas || 0)),
        dias: diasList
      };
    });

  const mesesChart = fechasTree.map(m => ({
    "Nombre del mes": m.mes,
    "pendientes": m.total_pendientes,
    "gestionadas": m.gestionadas || 0,
    "sin_auditar": Math.max(0, m.total_pendientes - (m.gestionadas || 0)),
    "pct_pendientes": 0.0
  }));

  const demoraMetrics = computeDemoraMetricsFromData(data, filters, activePendingItems);
  const avanceMetrics = computeAvanceAuditoriasMetrics(allItemsUnfiltered, localFeedbackStore, filters);

  // Calcular resumen filtrado de historias con Cierre Forzado (ETL + cierres dinámicos en sesión)
  const seenCfIds = new Set();
  const combinedCf = [];
  const pushCf = (cf) => {
    if (!cf) return;
    const cid = String(cf.id_cita || "").trim();
    if (cid && seenCfIds.has(cid)) return;
    if (cid) seenCfIds.add(cid);
    // Si en la sesión actual el caso fue auditado como resuelto normal, ya no es cierre forzado
    const lfb = (cid && localFeedbackStore[cid]) || (cf.id_cita_legacy && localFeedbackStore[String(cf.id_cita_legacy)]) || null;
    if (lfb && isResolvedAuditState(lfb.estado, lfb.estado_phc)) return;
    combinedCf.push(cf);
  };
  if (Array.isArray(data.cierres_forzados_items)) {
    for (let i = 0; i < data.cierres_forzados_items.length; i++) pushCf(data.cierres_forzados_items[i]);
  }
  if (Array.isArray(data._dynamicForcedItems)) {
    for (let i = 0; i < data._dynamicForcedItems.length; i++) pushCf(data._dynamicForcedItems[i]);
  }

  let cfRetiro = 0;
  let cfAutomatico = 0;
  let cfAuditados = 0;
  let cfSinAuditar = 0;
  for (let i = 0; i < combinedCf.length; i++) {
    const cf = combinedCf[i];
    if (isEspecialistaRetirado(null, cf.programa, null, cf.sede)) continue;
    const sNorm = removeAccents(normalizeSedeName(cf.sede || ""));
    if (sedeSet && !sedeSet.has(sNorm)) continue;
    const cNorm = removeAccents(cf.cencos_medico || "No asignado");
    if (cencosSet && !cencosSet.has(cNorm)) continue;
    const pNorm = removeAccents(cf.profesional || "");
    if (profSet && !profSet.has(pNorm)) continue;
    const prNorm = removeAccents(sanitizeProgramaName(cf.programa || ""));
    if (progSet && !progSet.has(prNorm)) continue;
    if (estadoPhcSet) {
      const eoNorm = removeAccents(cf.estado_origen || "");
      const ecNorm = removeAccents(cf.estado_cierre || "");
      if (!estadoPhcSet.has(eoNorm) && !estadoPhcSet.has(ecNorm)) continue;
    }
    const isoCf = parseIsoDate(cf.fecha || "");
    if (hasDateRange && isoCf) {
      if (filterDateFrom && isoCf < filterDateFrom) continue;
      if (filterDateTo && isoCf > filterDateTo) continue;
    }
    const anoCf = String(cf.ano || "").trim();
    if (anoSet && (!anoCf || !anoSet.has(anoCf))) continue;
    const mesCf = removeAccents(String(cf.mes || "").toLowerCase().trim());
    if (mesSet && (!mesCf || !mesSet.has(mesCf))) continue;
    const diaCf = Number(cf.dia);
    if (diaSet && (isNaN(diaCf) || !diaSet.has(diaCf))) continue;
    if (quinSet) {
      const qCf = removeAccents(String(cf.quincena || "").toLowerCase());
      const is1Q = qCf.includes("1") || (!isNaN(diaCf) && diaCf <= 15);
      if (!((quinSet.has("1ra quincena") && is1Q) || (quinSet.has("2da quincena") && !is1Q))) continue;
    }
    if (cf.estado_cierre === "Cierre forzado por retiro de profesional") cfRetiro++;
    else if (cf.estado_cierre === "Cierre forzado automático" || cf.estado_cierre === "Cierre forzado por no atención") cfAutomatico++;
    if (cf.auditada) cfAuditados++;
    else cfSinAuditar++;
  }
  const cierresForzadosSummary = {
    total_forzados: cfRetiro + cfAutomatico,
    por_retiro_profesional: cfRetiro,
    por_automatico: cfAutomatico,
    forzados_auditados: cfAuditados,
    forzados_sin_auditar: cfSinAuditar,
    pendientes_activos: items.length
  };

  return {
    ...data,
    filter_options: dynamicFilterOptions,
    kpis: {
      pendientes: totalPend,
      gestionadas: totalGest,
      en_progreso: totalProg,
      sin_auditar: totalSin,
      pct_cobertura: pctCob
    },
    sedes_summary: sedesSummary,
    sedes_chart: sedesChart,
    medicos_pending: medicosPending,
    fechas_tree: fechasTree,
    programas_chart: programasChart,
    meses_chart: mesesChart,
    avance_auditorias_meses: avanceMetrics.meses,
    avance_auditorias_sedes: avanceMetrics.sedes,
    detalle_pendientes: items,
    cierres_forzados_summary: cierresForzadosSummary,
    demora_medicos: demoraMetrics.medicos,
    demora_sedes: demoraMetrics.sedes,
    demora_meses: demoraMetrics.meses,
    demora_totales: demoraMetrics.totales
  };
}



var cachedDashboardByPeriodo = {};

/**
 * Sincroniza de forma atómica y centralizada el dataset activo
 * entre el hilo principal, el WebWorker en segundo plano y la memoria caché.
 * Garantiza que NUNCA exista desincronización entre el dataset que filtra
 * el hilo principal y el que filtra el WebWorker.
 */
function syncRawDashboardData(data, datasetName, sourceLabel = null) {
  if (!data) return;
  const pVal = datasetName || "ultimo_mes";
  rawDashboardData = data;
  currentLoadedDataset = pVal;
  cachedDashboardByPeriodo[pVal] = data;
  if (sourceLabel) rawDashboardData.data_source = sourceLabel;
  dynamicLatestMonthRange = computeLatestMonthDateRange(data);

  if (appWorker && _workerReady) {
    appWorker.postMessage({
      type: "SET_RAW_DATA",
      datasetName: pVal,
      rawData: rawDashboardData,
      localFbStore: localFeedbackStore
    });
  }
}

// --- OBTENER DATOS DE LA API ---
async function fetchDashboardData(forceRefresh = false) {
  // Carga inmediata de auditorías guardadas en localhost si aún no se han cargado
  if (isLocalhost && Object.keys(localFeedbackStore).length === 0) {
    try {
      const fbRes = await fetch("/api/feedback");
      if (fbRes.ok) {
        const fbJson = await fbRes.json();
        if (fbJson && typeof fbJson === "object") {
          Object.assign(localFeedbackStore, fbJson);
        }
      }
    } catch (e) { }
  }

  const pVal = currentFilters.periodo || "ultimo_mes";

  // 0. Consultar IndexedDB para carga ultra-veloz instantánea (0 ms red)
  if (!forceRefresh && !isLocalhost && !cachedDashboardByPeriodo[pVal]) {
    try {
      const idbEntry = await AgendaDB.getCachedDashboard(pVal);
      if (idbEntry && idbEntry.data && idbEntry.version === APP_CURRENT_VERSION) {
        console.info(`[IndexedDB] Datos del período '${pVal}' (${idbEntry.version}) cargados instantáneamente.`);
        syncRawDashboardData(idbEntry.data, pVal, isLocalhost ? "Caché SQL Server [IndexedDB]" : "Datos de Historias Clínicas [IndexedDB]");
        renderCurrentDataState();
        syncLiveFeedbackFromGoogleSheets();
        processOfflineAuditsQueue();
        return;
      }
    } catch (eIdb) {
      console.warn("[IndexedDB] Error leyendo caché local:", eIdb);
    }
  }

  if (!forceRefresh && cachedDashboardByPeriodo[pVal]) {
    syncRawDashboardData(cachedDashboardByPeriodo[pVal], pVal);
    const periodRange = computePeriodDateRange(rawDashboardData, pVal);
    if (!userHasCustomDateFilter && periodRange && periodRange.dateFrom) {
      currentFilters.dateFrom = periodRange.dateFrom;
      currentFilters.dateTo = periodRange.dateTo;
      const df = document.getElementById("dateFrom");
      const dt = document.getElementById("dateTo");
      if (df) df.value = periodRange.dateFrom;
      if (dt) dt.value = periodRange.dateTo;
    }
    renderCurrentDataState();
    return;
  }

  let rawData = null;



  // 1. Consultar archivos comprimidos GZIP (.json.gz) con DecompressionStream nativo (8.6x más rápido y liviano)
  if (typeof DecompressionStream !== "undefined") {
    const gzPathsToTry = [
      `./static/api/dashboard_${pVal}.json.gz`,
      `static/api/dashboard_${pVal}.json.gz`,
      `/static/api/dashboard_${pVal}.json.gz`,
      `./api/dashboard_${pVal}.json.gz`,
      `/api/dashboard_${pVal}.json.gz`
    ];
    if (pVal === "ultimo_mes") {
      gzPathsToTry.push(`./static/api/dashboard.json.gz`, `static/api/dashboard.json.gz`);
    }
    for (const path of gzPathsToTry) {
      try {
        const res = await fetch(`${path}?t=${Date.now()}`, { cache: "no-store" });
        if (res.ok) {
          const ds = new DecompressionStream("gzip");
          const decompressed = res.body.pipeThrough(ds);
          const rawText = await new Response(decompressed).text();
          const json = JSON.parse(rawText);
          if (json && json.sedes_summary) {
            rawData = json;
            rawData.data_source = isLocalhost ? "Caché SQL Server (172.200.6.135) [GZIP]" : "Datos de Historias Clínicas (AGENDAWEB) [GZIP]";
            break;
          }
        }
      } catch (eGz) { }
    }
  }

  // 2. Fallback a .json sin comprimir si .json.gz no estuvo disponible
  if (!rawData) {
    const pathsToTry = [
      `./static/api/dashboard_${pVal}.json`,
      `static/api/dashboard_${pVal}.json`,
      `/static/api/dashboard_${pVal}.json`,
      `./api/dashboard_${pVal}.json`,
      `/api/dashboard_${pVal}.json`
    ];
    if (pVal === "ultimo_mes") {
      pathsToTry.push(`./api/dashboard.json`, `/api/dashboard.json`);
    }
  for (const path of pathsToTry) {
    try {
      const res = await fetch(`${path}?t=${Date.now()}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (json && json.sedes_summary) {
          rawData = json;
          rawData.data_source = isLocalhost ? "Caché SQL Server (172.200.6.135)" : "Datos de Historias Clínicas (AGENDAWEB)";
          break;
        }
      }
    } catch (e) { }
    }
  }

  // 3. Si estamos en localhost y no hubo archivo estático, intentar servidor dinámico local
  if (!rawData && isLocalhost) {
    try {
      const res = await fetch("/api/dashboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filters: { periodo: pVal } })
      });
      if (res.ok) {
        rawData = await res.json();
        rawData.data_source = "Servidor Local Dinámico (SQL Server)";
      }
    } catch (err) { }
  }

  if (!rawData) {
    console.warn(`No se pudieron cargar datos para el periodo '${pVal}'.`);
    const tbody = document.querySelector("#tblDetalle tbody");
    if (tbody && !rawDashboardData) {
      tbody.innerHTML = '<tr><td colspan="12" class="center">No fue posible conectar con los datos. Por favor verifique su conexión o recargue la página.</td></tr>';
    }
    return;
  }
  rawData = sanitizeRawDashboardData(rawData);
  try {
    const curVer = (typeof SYSTEM_VERSION !== "undefined" && SYSTEM_VERSION) ? SYSTEM_VERSION : (rawData.version || APP_CURRENT_VERSION);
    AgendaDB.setCachedDashboard(pVal, rawData, curVer);
  } catch (eIdb) {}

  syncRawDashboardData(rawData, pVal, rawData.data_source);
  

  // Calcular dinámicamente el rango del período seleccionado en el conjunto de datos
  dynamicLatestMonthRange = computeLatestMonthDateRange(rawData);
  const periodRange = computePeriodDateRange(rawData, pVal);

  if (!userHasCustomDateFilter && periodRange && periodRange.dateFrom) {
    currentFilters.dateFrom = periodRange.dateFrom;
    currentFilters.dateTo = periodRange.dateTo;
    const df = document.getElementById("dateFrom");
    const dt = document.getElementById("dateTo");
    if (df) df.value = periodRange.dateFrom;
    if (dt) dt.value = periodRange.dateTo;
  }

  // Renderizado síncrono inicial garantizado para pintar tablas de inmediato
  const initialData = applyClientFiltersToData(rawDashboardData, currentFilters);
  applyRenderedDataToUI(initialData);

  // Sincronizar en vivo auditorías desde Google Sheets relacionando por ID Cita
  syncLiveFeedbackFromGoogleSheets();
}

function renderCurrentDataState() {
  if (!rawDashboardData) return;

  // Si el Web Worker está activo, delegar el cómputo en segundo plano fuera del hilo principal
  if (appWorker && _workerReady) {
    const reqId = ++_workerReqId;
    const activeQArr = Array.from(
      (typeof currentQuickFilters !== 'undefined' && currentQuickFilters && currentQuickFilters.size > 0)
        ? currentQuickFilters
        : (currentQuickFilter && currentQuickFilter !== 'all' ? new Set(currentQuickFilter.split(',').filter(Boolean)) : new Set())
    );

    appWorker.postMessage({
      type: "APPLY_FILTERS",
      reqId: reqId,
      datasetName: currentLoadedDataset,
      filters: currentFilters,
      quickFilters: activeQArr,
      userHasCustomDateFilter: !!userHasCustomDateFilter
    });
    return;
  }

  // Fallback síncrono en hilo principal (optimizado O(1))
  let data = applyClientFiltersToData(rawDashboardData, currentFilters);
  applyRenderedDataToUI(data);
}

function applyRenderedDataToUI(data) {
  if (!data && rawDashboardData) {
    data = applyClientFiltersToData(rawDashboardData, currentFilters);
  }
  if (!data) return;

  // Auto-validación de filtros contra las opciones dinámicas del dataset actual:
  // Si se cambió de período o un filtro previo ya no existe en los datos, filtrarlo
  if (data.filter_options) {
    let reapply = false;
    if (Array.isArray(currentFilters.mes) && currentFilters.mes.length > 0 && data.filter_options.meses) {
      if (currentLoadedDataset === "ambos" || (!userHasCustomDateFilter && currentFilters.periodo !== "ambos")) {
        const validMeses = new Set(data.filter_options.meses.map(m => m.toLowerCase()));
        const filtered = currentFilters.mes.filter(m => validMeses.has(m.toLowerCase()));
        if (filtered.length !== currentFilters.mes.length) {
          currentFilters.mes = filtered;
          reapply = true;
        }
      }
    }
    if (Array.isArray(currentFilters.dia) && currentFilters.dia.length > 0 && data.filter_options.dias) {
      const validDias = new Set(data.filter_options.dias.map(Number));
      const filtered = currentFilters.dia.filter(d => validDias.has(Number(d)));
      if (filtered.length !== currentFilters.dia.length) {
        currentFilters.dia = filtered;
        reapply = true;
      }
    }
    if (Array.isArray(currentFilters.ano) && currentFilters.ano.length > 0 && data.filter_options.anos) {
      const validAnos = new Set(data.filter_options.anos.map(String));
      const filtered = currentFilters.ano.filter(a => validAnos.has(String(a)));
      if (filtered.length !== currentFilters.ano.length) {
        currentFilters.ano = filtered;
        reapply = true;
      }
    }
    if (Array.isArray(currentFilters.estado_phc) && currentFilters.estado_phc.length > 0 && data.filter_options.estados_phc) {
      const validEstados = new Set(data.filter_options.estados_phc.map(e => removeAccents(e)));
      const filtered = currentFilters.estado_phc.filter(e => validEstados.has(removeAccents(e)));
      if (filtered.length !== currentFilters.estado_phc.length) {
        currentFilters.estado_phc = filtered;
        reapply = true;
      }
    }
    if (reapply) {
      renderCurrentDataState();
      return;
    }
  }

  try { renderKpiCards(data); } catch (e) { console.error("Error KPI cards:", e); }
  try { updateHeaderMeta(data.data_source, data.last_update_info); } catch (e) { console.error("Error header meta:", e); }
  try { updateFilterOptions(data.filter_options || (rawDashboardData && rawDashboardData.filter_options)); } catch (e) { console.error("Error filter options:", e); }

  try { renderActiveFilterChips(); } catch (e) { console.error("Error filter chips:", e); }

  try { renderTblSedes(data.sedes_summary); } catch (e) { console.error("Error tbl sedes:", e); }
  try { renderTblMedicos(data.medicos_pending); } catch (e) { console.error("Error tbl medicos:", e); }
  try { renderTreeView(data.fechas_tree, data.kpis ? data.kpis.pendientes : 0); } catch (e) { console.error("Error tree view:", e); }

  currentDetalleData = data.detalle_pendientes || [];
  _citasByIdMap = null; // Construcción perezosa bajo demanda (ahorra 23.000 iteraciones en el hilo principal)
  try { applyClientSearchAndPaginate(); } catch (e) { console.error("Error detalle paginate:", e); }

  const isDashActive = typeof currentMainView !== "undefined" && currentMainView === "dashboard";
  if (isDashActive) {
    try {
      updateDashboardAnalyticsView(data);
      _dashboardNeedsUpdate = false;
    } catch (e) { console.error("Error dashboard analytics view:", e); }
  } else {
    _dashboardNeedsUpdate = true;
  }
}

async function syncLiveFeedbackFromGoogleSheets(isManual = false) {
  if (!OFFICIAL_APPS_SCRIPT_URL) return 0;
  try {
    const res = await fetch(`${OFFICIAL_APPS_SCRIPT_URL}?action=get_all_feedback`);
    if (!res.ok) return 0;
    const json = await res.json();
    if (json && json.result === "success" && Array.isArray(json.records)) {
      let updatedCount = 0;
      const remoteMap = {};
      const newLocalStore = { ...localFeedbackStore };
      const apptLookup = {};
      if (rawDashboardData && Array.isArray(rawDashboardData.detalle_pendientes)) {
        rawDashboardData.detalle_pendientes.forEach(item => {
          if (!item) return;
          if (item.id_cita) apptLookup[String(item.id_cita)] = item;
          if (item.id_cita_legacy) apptLookup[String(item.id_cita_legacy)] = item;
          if (item.orden_phc) apptLookup[String(item.orden_phc)] = item;
        });
      }

      json.records.forEach(r => {
        if (r.id_cita) {
          const cid = String(r.id_cita).trim();
          const aud = String(r.auditor || "").trim();
          const estVal = String(r.estado || "").trim();
          const phcVal = String(r.estado_phc || "").trim();
          if (!estVal && !phcVal) return;
          // Excluir registros de prueba
          if (cid.startsWith("test_") || cid.startsWith("TEST_") || aud === "Test Runner" || aud.toLowerCase().includes("prueba")) {
            return;
          }
          const prev = localFeedbackStore[cid] || {};
          const appt = apptLookup[cid] || null;

          // Conservar y acumular historial de re-auditorías previas
          let mergedHistorial = [];
          if (Array.isArray(r.historial) && r.historial.length > 0) {
            mergedHistorial = [...r.historial];
          } else if (Array.isArray(prev.historial) && prev.historial.length > 0) {
            mergedHistorial = [...prev.historial];
          }

          if (prev.auditor || prev.estado_phc || prev.estado) {
            const isDifferent = (prev.fecha_gestion && r.fecha_gestion && prev.fecha_gestion !== r.fecha_gestion) ||
                                (prev.estado_phc && r.estado_phc && prev.estado_phc !== r.estado_phc) ||
                                (prev.nota_aclaratoria && r.nota_aclaratoria && prev.nota_aclaratoria !== r.nota_aclaratoria);
            if (isDifferent) {
              const snapshot = {
                estado: prev.estado || "",
                nota_aclaratoria: prev.nota_aclaratoria || prev.estado || "",
                estado_phc: prev.estado_phc || "",
                observacion: prev.observacion || "",
                auditor: prev.auditor || "",
                fecha_gestion: prev.fecha_gestion || ""
              };
              const isDup = mergedHistorial.some(h =>
                h.fecha_gestion === snapshot.fecha_gestion &&
                h.estado_phc === snapshot.estado_phc &&
                h.auditor === snapshot.auditor
              );
              if (!isDup) mergedHistorial.push(snapshot);
            }
          }

          const itemObj = {
            ...prev,
            id_cita: cid,
            estado: r.estado || prev.estado,
            nota_aclaratoria: r.nota_aclaratoria || r.estado || prev.nota_aclaratoria || prev.estado,
            estado_phc: (r.estado_phc !== undefined && r.estado_phc !== null) ? r.estado_phc : (prev.estado_phc || ""),
            observacion: (r.observacion !== undefined && r.observacion !== null) ? r.observacion : (prev.observacion || ""),
            auditor: r.auditor || prev.auditor || "",
            fecha_gestion: r.fecha_gestion || prev.fecha_gestion || "",
            cedula_auditor: r.cedula_auditor || prev.cedula_auditor || "",
            ip_equipo: r.ip_equipo || prev.ip_equipo || "",
            usuario_pc: r.usuario_pc || prev.usuario_pc || "",
            nombre_equipo: r.nombre_equipo || prev.nombre_equipo || "",
            sede: r.sede || prev.sede || (appt ? appt.sede : "") || "",
            fecha_cita: r.fecha_cita || prev.fecha_cita || (appt ? (appt.fecha || appt.fecha_cita) : "") || "",
            hora_cita: r.hora_cita || prev.hora_cita || (appt ? appt.hora_cita : "") || "",
            programa: r.programa || prev.programa || (appt ? appt.programa : "") || "",
            id_profesional: r.id_profesional || prev.id_profesional || (appt ? (appt.cedula_profesional || appt.id_profesional) : "") || "",
            nombre_profesional: r.nombre_profesional || prev.nombre_profesional || (appt ? appt.profesional : "") || "",
            historial: mergedHistorial,
            synced: true
          };
          remoteMap[cid] = itemObj;
          newLocalStore[cid] = itemObj;
        }
      });

      // Conservar gestiones locales pendientes de sincronizar
      Object.entries(localFeedbackStore).forEach(([k, v]) => {
        if (v && v.synced === false && !newLocalStore[k]) {
          newLocalStore[k] = v;
        }
      });

      localFeedbackStore = newLocalStore;
      invalidateFeedbackCache();
      if (appWorker && _workerReady) {
        appWorker.postMessage({
          type: "UPDATE_FEEDBACK",
          localFbStore: localFeedbackStore
        });
      }
      try {
        localStorage.setItem("agendaweb_local_feedbacks", JSON.stringify(localFeedbackStore));
      } catch (e) { }

      if (rawDashboardData && rawDashboardData.detalle_pendientes) {
        rawDashboardData.detalle_pendientes.forEach(item => {
          const r = getFeedbackForAppointment(item, remoteMap);
          if (r) {
            let targetPhc = item.estado_phc;
            if (!isResolvedAuditState(r.estado, r.estado_phc)) {
              const auditedPhc = String(r.estado_phc || "").trim();
              targetPhc = (auditedPhc.toLowerCase() === "en progreso" || String(r.estado || "").toLowerCase().includes("progreso"))
                ? "En progreso"
                : "Pendiente";
            } else if (r.estado_phc) {
              targetPhc = r.estado_phc;
            }
            const hasChanged = (item.estado_phc !== targetPhc) ||
              (item.estado_fb !== r.estado) ||
              (item.nota_aclaratoria !== (r.nota_aclaratoria || r.estado)) ||
              (item.observacion_fb !== (r.observacion || "")) ||
              (item.auditor_fb !== (r.auditor || ""));
            if (targetPhc) {
              item.estado_phc = targetPhc;
              item._phcNorm = removeAccents(targetPhc);
            }
            item.estado_fb = r.estado;
            item.nota_aclaratoria = r.nota_aclaratoria || r.estado;
            item.observacion_fb = r.observacion || "";
            item.auditor_fb = r.auditor || "";
            item.fecha_fb = r.fecha_gestion || "";
            if (hasChanged) updatedCount++;
          }
        });
      }

      if (updatedCount > 0 || isManual) {
        console.log(`[Google Sheets Live Sync] ${updatedCount} registros de auditoría sincronizados en vivo.`);
        renderCurrentDataState();
      }

      if (currentMainView === "dashboard" && rawDashboardData) {
        updateDashboardModalKPIs();
      }

      const updateEl = document.getElementById("updateDate");
      if (updateEl) {
        const timeStr = new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
        const curTitle = updateEl.title || "";
        updateEl.title = curTitle.split(" | ")[0] + ` | Auditorías en vivo: ${timeStr}`;
      }
      processOfflineAuditsQueue();

      return Object.keys(newLocalStore).length;
    }
  } catch (e) {
    console.warn("Aviso al obtener retroalimentación en vivo desde Google Sheets:", e);
  }
  return 0;
}

async function refreshLiveFeedbacks() {
  const btn = document.getElementById("btnRefreshLive");
  const icon = btn ? btn.querySelector("i") : null;

  if (btn) btn.disabled = true;
  if (icon) icon.className = "fa-solid fa-arrows-rotate fa-spin";

  showToast("Sincronizando auditorías realizadas en Google Sheets...");

  try {
    if (isLocalhost) {
      try {
        await fetch("/api/sync_feedback", { method: "POST" });
      } catch (ex) {
        console.warn("Aviso al sincronizar feedback con servidor local:", ex);
      }
    }

    const totalRemote = await syncLiveFeedbackFromGoogleSheets(true);
    if (totalRemote > 0) {
      showToast(`¡Se han sincronizado ${totalRemote} auditorías en vivo desde Google Sheets!`);
    } else {
      showToast("Las auditorías están al día con Google Sheets.");
    }
  } catch (e) {
    showToast("Aviso al refrescar auditorías desde Google Sheets.");
  } finally {
    setTimeout(() => {
      if (btn) btn.disabled = false;
      if (icon) icon.className = "fa-solid fa-arrows-rotate";
    }, 400);
  }
}





function updateHeaderMeta(dataSource, lastUpdateInfo) {
  const btnSync = document.getElementById("btnManualSync");
  const updateDateElem = document.getElementById("updateDate");

  if (lastUpdateInfo) {
    const lastDateStr = lastUpdateInfo.last_date || lastUpdateInfo.checked_at;
    if (updateDateElem && lastDateStr) {
      const parts = lastDateStr.split(" ")[0].split("-");
      let formattedDate = lastDateStr;
      if (parts.length === 3) {
        const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
        formattedDate = dateObj.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
      }
      updateDateElem.innerHTML = `${formattedDate}<br><small>Fecha de actualización</small>`;
    }
  }

  if (btnSync) {
    if (isLocalhost) {
      btnSync.style.display = "inline-flex";
      btnSync.disabled = false;
      btnSync.classList.remove("btn-disabled");
      btnSync.title = "Haz clic para verificar si existen nuevas historias clínicas en la base de datos SQL Server";
      btnSync.innerHTML = `<i class="fa-solid fa-rotate"></i> Actualizar datos de cierre`;
    } else {
      btnSync.style.display = "none";
    }
  }
}



async function fetchConfig() {
  try {
    let cfg = null;
    try {
      const res = await fetch("/api/feedback");
      if (res.ok) {
        const data = await res.json();
        if (data && data.config) cfg = data.config;
        if (data && data.feedback && typeof data.feedback === "object") {
          Object.assign(localFeedbackStore, data.feedback);
          try {
            localStorage.setItem("agendaweb_local_feedbacks", JSON.stringify(localFeedbackStore));
          } catch (e) { }
          if (currentMainView === "dashboard" && rawDashboardData) {
            updateDashboardModalKPIs();
          }
        }
      }
    } catch (e) { }

    try {
      let fbData = null;
      if (typeof DecompressionStream !== "undefined") {
        for (const gzPath of [`./static/api/feedback.json.gz?_t=${Date.now()}`, `static/api/feedback.json.gz?_t=${Date.now()}`]) {
          try {
            const resGz = await fetch(gzPath, { cache: "no-store" });
            if (resGz.ok) {
              const ds = new DecompressionStream("gzip");
              const decompressed = resGz.body.pipeThrough(ds);
              const rawText = await new Response(decompressed).text();
              fbData = JSON.parse(rawText);
              if (fbData && typeof fbData === "object") break;
            }
          } catch (eGz) { }
        }
      }
      if (!fbData) {
        const resFb = await fetch(`./static/api/feedback.json?_t=${Date.now()}`, { cache: "no-store" });
        if (resFb.ok) {
          fbData = await resFb.json();
        }
      }
      if (fbData && typeof fbData === "object") {
        // Fusionar preservando ediciones locales no sincronizadas
        const merged = { ...fbData };
        if (localFeedbackStore && typeof localFeedbackStore === "object") {
          Object.entries(localFeedbackStore).forEach(([k, v]) => {
            if (v && v.synced === false) {
              merged[k] = v;
            }
          });
        }
        localFeedbackStore = merged;
        try {
          localStorage.setItem("agendaweb_local_feedbacks", JSON.stringify(localFeedbackStore));
        } catch (e) { }
        if (currentMainView === "dashboard" && rawDashboardData) {
          updateDashboardModalKPIs();
        }
      }
    } catch (eFb) { }

    if (!cfg) {
      try {
        const res2 = await fetch("config.json");
        if (res2.ok) {
          cfg = await res2.json();
        }
      } catch (e2) { }
    }

    if (cfg) {
      if (cfg.cis_mappings && typeof cfg.cis_mappings === 'object') {
        const isSame = JSON.stringify(currentCisMappings) === JSON.stringify(cfg.cis_mappings);
        currentCisMappings = cfg.cis_mappings;
        if (!isSame && rawDashboardData) {
          rawDashboardData = sanitizeRawDashboardData(rawDashboardData);
          renderCurrentDataState();
        }
      }
      if (cfg.google_sheets_url) {
        const elUrl = document.getElementById("googleSheetsUrl");
        if (elUrl) elUrl.value = cfg.google_sheets_url;
        const elStatus = document.getElementById("sheetsStatusText");
        if (elStatus) elStatus.innerText = "Google Sheets Conectado";
      }
    }
  } catch (err) {
    // Modo estático o sin backend local; sin efecto adverso
  }
}

let userCedulaMap = {};
let userActivoMap = {};

function toNomPropio(str) {
  if (!str) return "";
  return str.trim().split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ");
}

// --- SISTEMA MULTI-SELECT POWER BI ---
var currentFilterOptions = {
  ano: [],
  mes: [],
  dia: [],
  quincena: ["1ra Quincena", "2da Quincena"],
  sede: [],
  cencos_medico: [],
  programa: [],
  profesional: [],
  estado_phc: [],
  auditores: []
};
var currentFilterCounts = {};

function updateFilterOptions(opts) {
  if (!opts) return;
  try { updateDatePresetsTriggerBadge(); } catch(e){}

  currentFilterCounts = (opts && opts.counts) || {};

  currentFilterOptions.ano = opts.anos || [];
  currentFilterOptions.mes = opts.meses || [];
  currentFilterOptions.dia = opts.dias || [];
  currentFilterOptions.quincena = opts.quincenas || ["1ra Quincena", "2da Quincena"];
  currentFilterOptions.sede = Array.from(new Set((opts.sedes || []).map(normalizeSedeName).filter(Boolean))).sort();
  currentFilterOptions.cencos_medico = (opts.cencos_medicos && opts.cencos_medicos.length > 0) ? opts.cencos_medicos : ((rawDashboardData && rawDashboardData.filter_options && rawDashboardData.filter_options.cencos_medicos) || []);
  rawComboOptions.cencos_medicos = currentFilterOptions.cencos_medico;
  currentFilterOptions.programa = opts.programas || [];
  currentFilterOptions.profesional = opts.profesionales || [];
  currentFilterOptions.estado_phc = opts.estados_phc || opts.estado_phc || ["Asistida sin atención", "Confirmada", "En progreso", "Inasistencia"];

  rawComboOptions.sedes = currentFilterOptions.sede;
  rawComboOptions.programas = currentFilterOptions.programa;
  rawComboOptions.profesionales = currentFilterOptions.profesional;
  rawComboOptions.estados_phc = currentFilterOptions.estado_phc;

  const rawList = (opts.auditores && opts.auditores.length > 0) ? opts.auditores : (opts.profesionales || []);
  const auditorMap = new Map();
  rawList.forEach(item => {
    const norm = toNomPropio(item);
    if (norm && !auditorMap.has(norm.toLowerCase())) {
      auditorMap.set(norm.toLowerCase(), norm);
    }
  });
  rawComboOptions.auditores = Array.from(auditorMap.values()).sort();

  if (opts.user_cedula_map) {
    userCedulaMap = opts.user_cedula_map;
  }
  if (opts.user_activo_map) {
    userActivoMap = opts.user_activo_map;
  }

  // Refrescar cada uno de los seccionadores multi-select (solo renderizar opciones del desplegable abierto para 60 FPS)
  ['ano', 'mes', 'dia', 'quincena', 'sede', 'cencos_medico', 'programa', 'profesional', 'estado_phc'].forEach(key => {
    updateMultiSelectTriggerLabel(key);
    const box = document.getElementById(`msBox_${key}`);
    if (box && box.classList.contains("open")) {
      const searchInput = document.getElementById(`msSearch_${key}`);
      const q = searchInput ? searchInput.value : "";
      renderMultiSelectOptions(key, q, true);
    }
  });
}

function isOptionSelected(key, val) {
  const arr = currentFilters[key] || [];
  if (arr.length === 0) return false;
  const valStr = removeAccents(val);
  return arr.some(x => removeAccents(x) === valStr);
}

function updateMultiSelectTriggerLabel(key) {
  const labelEl = document.getElementById(`msLabel_${key}`);
  const triggerEl = document.querySelector(`#msBox_${key} .multi-select-trigger`);
  if (!labelEl || !triggerEl) return;

  const sel = currentFilters[key] || [];
  const defaultText = (key === 'ano' || key === 'dia' || key === 'estado_phc' || key === 'cencos_medico') ? "Todos" : "Todas";

  const oldBadge = triggerEl.querySelector(".multi-select-count-badge");
  if (oldBadge) oldBadge.remove();

  const totalOpts = (currentFilterOptions[key] || []).length;

  if (sel.length === 0 || (totalOpts > 0 && sel.length >= totalOpts)) {
    labelEl.innerText = defaultText;
    labelEl.title = defaultText;
    triggerEl.classList.remove("has-selection");
  } else if (sel.length === 1) {
    labelEl.innerText = String(sel[0]);
    labelEl.title = String(sel[0]);
    triggerEl.classList.add("has-selection");
  } else if (sel.length === 2) {
    labelEl.innerText = `${sel[0]}, ${sel[1]}`;
    labelEl.title = `${sel[0]}, ${sel[1]}`;
    triggerEl.classList.add("has-selection");
    const badge = document.createElement("span");
    badge.className = "multi-select-count-badge";
    badge.innerText = "2";
    triggerEl.insertBefore(badge, triggerEl.querySelector(".multi-select-arrow"));
  } else {
    labelEl.innerText = `${sel.length} seleccionados`;
    labelEl.title = sel.join(", ");
    triggerEl.classList.add("has-selection");
    const badge = document.createElement("span");
    badge.className = "multi-select-count-badge";
    badge.innerText = String(sel.length);
    triggerEl.insertBefore(badge, triggerEl.querySelector(".multi-select-arrow"));
  }
}

const MS_BATCH_SIZE = 150;
const multiSelectRenderState = {};

function createMultiSelectOptionRow(key, optVal) {
  const isChecked = isOptionSelected(key, optVal);
  const row = document.createElement("label");
  row.className = "multi-select-option" + (isChecked ? " is-selected" : "");
  row.title = String(optVal);

  const chk = document.createElement("input");
  chk.type = "checkbox";
  chk.checked = isChecked;
  chk.onchange = (e) => {
    e.stopPropagation();
    toggleMultiSelectOption(key, optVal, true);
  };

  const span = document.createElement("span");
  span.className = "ms-opt-text";
  span.innerText = String(optVal);
  span.title = String(optVal);

  row.appendChild(chk);
  row.appendChild(span);

  // Contadores numéricos faceted en desplegables (Mejora 2)
  const catCounts = currentFilterCounts[key];
  if (catCounts && catCounts[optVal] !== undefined) {
    const cVal = catCounts[optVal];
    const badgeCount = document.createElement("span");
    badgeCount.className = "ms-opt-count" + (cVal === 0 ? " zero-count" : "");
    badgeCount.innerText = cVal.toLocaleString('es-CO');
    row.appendChild(badgeCount);
  }

  row.onclick = (e) => {
    if (e.target === chk) return;
    e.preventDefault();
    e.stopPropagation();
    chk.checked = !chk.checked;
    toggleMultiSelectOption(key, optVal, true);
  };

  return row;
}

function renderNextOptionBatch(key) {
  const container = document.getElementById(`msOptions_${key}`);
  const state = multiSelectRenderState[key];
  if (!container || !state) return;

  const { filteredOpts, renderedCount } = state;
  if (renderedCount >= filteredOpts.length) {
    updateScrollHint(key);
    return;
  }

  const nextBatch = filteredOpts.slice(renderedCount, renderedCount + MS_BATCH_SIZE);
  const frag = document.createDocumentFragment();

  nextBatch.forEach(optVal => {
    frag.appendChild(createMultiSelectOptionRow(key, optVal));
  });

  const hint = container.querySelector(".multi-select-scroll-hint");
  if (hint) {
    container.insertBefore(frag, hint);
  } else {
    container.appendChild(frag);
  }

  state.renderedCount += nextBatch.length;
  updateScrollHint(key);
}

function updateScrollHint(key) {
  const container = document.getElementById(`msOptions_${key}`);
  const state = multiSelectRenderState[key];
  if (!container || !state) return;

  let hint = container.querySelector(".multi-select-scroll-hint");
  const total = state.filteredOpts.length;
  const current = state.renderedCount;

  if (total <= MS_BATCH_SIZE) {
    if (hint) hint.remove();
    return;
  }

  if (!hint) {
    hint = document.createElement("div");
    hint.className = "multi-select-scroll-hint";
    container.appendChild(hint);
  }

  if (current < total) {
    hint.innerHTML = `<small style="color:#64748b; font-size:10.5px; display:block; padding:6px 8px; text-align:center; background:#f8fafc; border-top:1px dashed #e2e8f0; font-weight:500;">Mostrando ${current} de ${total.toLocaleString('es-CO')} opciones (desplaza hacia abajo para ver más)</small>`;
  } else {
    hint.innerHTML = `<small style="color:#10b981; font-size:10.5px; display:block; padding:6px 8px; text-align:center; background:#f8fafc; border-top:1px solid #e2e8f0; font-weight:600;"><i class="fa-solid fa-check"></i> Todas las ${total.toLocaleString('es-CO')} opciones cargadas</small>`;
  }
}

function renderMultiSelectOptions(key, searchQuery = "", preserveCount = false) {
  const container = document.getElementById(`msOptions_${key}`);
  if (!container) return;

  let rawOpts = currentFilterOptions[key] || [];
  if (rawOpts.length === 0) {
    if (key === 'cencos_medico') {
      if (rawDashboardData && rawDashboardData.filter_options && Array.isArray(rawDashboardData.filter_options.cencos_medicos) && rawDashboardData.filter_options.cencos_medicos.length > 0) {
        rawOpts = rawDashboardData.filter_options.cencos_medicos;
        currentFilterOptions.cencos_medico = rawOpts;
      } else if (rawDashboardData && Array.isArray(rawDashboardData.detalle_pendientes)) {
        rawOpts = Array.from(new Set(rawDashboardData.detalle_pendientes.map(d => d.cencos_medico).filter(Boolean))).sort();
        currentFilterOptions.cencos_medico = rawOpts;
      }
    }
  }
  const normQuery = removeAccents((searchQuery || "").trim());

  const filteredOpts = normQuery
    ? rawOpts.filter(o => removeAccents(String(o)).includes(normQuery))
    : rawOpts;

  const prevScrollTop = container.scrollTop;
  const prevCount = preserveCount && multiSelectRenderState[key] ? multiSelectRenderState[key].renderedCount : 0;

  container.innerHTML = "";

  if (filteredOpts.length === 0) {
    container.innerHTML = `<div class="multi-select-empty">Sin coincidencias</div>`;
    const selectAllBox = document.getElementById(`msCheckAll_${key}`);
    if (selectAllBox) {
      selectAllBox.checked = false;
      selectAllBox.indeterminate = false;
    }
    multiSelectRenderState[key] = { filteredOpts: [], renderedCount: 0 };
    return;
  }

  const selectAllBox = document.getElementById(`msCheckAll_${key}`);
  if (selectAllBox) {
    const visibleSelectedCount = filteredOpts.filter(o => isOptionSelected(key, o)).length;
    if (filteredOpts.length > 0 && visibleSelectedCount === filteredOpts.length) {
      selectAllBox.checked = true;
      selectAllBox.indeterminate = false;
    } else if (visibleSelectedCount > 0) {
      selectAllBox.checked = false;
      selectAllBox.indeterminate = true;
    } else {
      selectAllBox.checked = false;
      selectAllBox.indeterminate = false;
    }
  }

  multiSelectRenderState[key] = {
    filteredOpts: filteredOpts,
    renderedCount: 0
  };

  const initialBatchCount = Math.max(MS_BATCH_SIZE, Math.min(prevCount || MS_BATCH_SIZE, filteredOpts.length));
  const initialBatch = filteredOpts.slice(0, initialBatchCount);
  const frag = document.createDocumentFragment();
  initialBatch.forEach(optVal => {
    frag.appendChild(createMultiSelectOptionRow(key, optVal));
  });
  container.appendChild(frag);
  multiSelectRenderState[key].renderedCount = initialBatch.length;
  updateScrollHint(key);

  if (preserveCount && prevScrollTop > 0) {
    container.scrollTop = prevScrollTop;
  } else if (!preserveCount) {
    container.scrollTop = 0;
  }

  container.onscroll = () => {
    if (container.scrollTop + container.clientHeight >= container.scrollHeight - 150) {
      renderNextOptionBatch(key);
    }
  };
}

function toggleMultiSelectPopover(key, e) {
  if (e) {
    e.stopPropagation();
    e.preventDefault();
  }
  const box = document.getElementById(`msBox_${key}`);
  if (!box) return;
  const wasOpen = box.classList.contains("open");
  closeAllMultiSelects();
  if (!wasOpen) {
    box.classList.add("open");
    const card = box.closest(".filter-card");
    if (card) card.classList.add("filter-card-open");
    const searchInput = document.getElementById(`msSearch_${key}`);
    if (searchInput) {
      searchInput.value = "";
      setTimeout(() => searchInput.focus(), 50);
    }
    renderMultiSelectOptions(key, "");

    const popover = document.getElementById(`msPopover_${key}`);
    if (popover) {
      popover.style.left = "0";
      popover.style.right = "auto";
      const rect = popover.getBoundingClientRect();
      const vw = window.innerWidth || document.documentElement.clientWidth;
      if (rect.right > vw - 12) {
        popover.style.left = "auto";
        popover.style.right = "0";
        const newRect = popover.getBoundingClientRect();
        if (newRect.left < 8) {
          popover.style.left = "0";
          popover.style.right = "auto";
          popover.style.maxWidth = `${Math.max(220, vw - 24)}px`;
        }
      }
    }
  }
}

function closeAllMultiSelects() {
  document.querySelectorAll(".multi-select-box.open").forEach(b => b.classList.remove("open"));
  document.querySelectorAll(".filter-card-open").forEach(c => c.classList.remove("filter-card-open"));
}

function onMultiSelectSearch(key) {
  const input = document.getElementById(`msSearch_${key}`);
  const q = input ? input.value : "";
  renderMultiSelectOptions(key, q);
}

function toggleSelectAll(key) {
  currentPage = 1;
  const rawOpts = currentFilterOptions[key] || [];
  const searchInput = document.getElementById(`msSearch_${key}`);
  const query = searchInput ? searchInput.value.trim() : "";
  const normQuery = removeAccents(query);
  const visibleOpts = normQuery ? rawOpts.filter(o => removeAccents(String(o)).includes(normQuery)) : rawOpts;

  if (visibleOpts.length === 0) return;

  const allVisibleSelected = visibleOpts.every(o => isOptionSelected(key, o));
  const shouldSelectAll = !allVisibleSelected;

  if (shouldSelectAll) {
    if (!normQuery) {
      if (key === 'dia') {
        currentFilters.dia = rawOpts.map(Number);
      } else if (key === 'ano') {
        currentFilters.ano = rawOpts.map(String);
      } else {
        currentFilters[key] = [...rawOpts];
      }
    } else {
      const set = new Set((currentFilters[key] || []).map(x => removeAccents(x)));
      visibleOpts.forEach(o => {
        if (!set.has(removeAccents(o))) {
          if (key === 'dia') {
            currentFilters.dia.push(Number(o));
          } else if (key === 'ano') {
            currentFilters.ano.push(String(o));
          } else {
            currentFilters[key].push(o);
          }
        }
      });
    }
  } else {
    if (!normQuery) {
      currentFilters[key] = [];
    } else {
      const visibleSet = new Set(visibleOpts.map(o => removeAccents(o)));
      currentFilters[key] = (currentFilters[key] || []).filter(o => !visibleSet.has(removeAccents(o)));
    }
  }

  updateMultiSelectTriggerLabel(key);
  renderMultiSelectOptions(key, query);
  renderCurrentDataState();
}

var _renderDataTimer = null;
function scheduleRenderCurrentDataState(delay = 80) {
  if (_renderDataTimer) clearTimeout(_renderDataTimer);
  _renderDataTimer = setTimeout(() => {
    _renderDataTimer = null;
    renderCurrentDataState();
  }, delay);
}

function toggleMultiSelectOption(key, optVal, keepScroll = false) {
  currentPage = 1;
  let arr = [...(currentFilters[key] || [])];
  const valNorm = removeAccents(optVal);

  const idx = arr.findIndex(x => removeAccents(x) === valNorm);
  if (idx >= 0) {
    arr.splice(idx, 1);
  } else {
    if (key === 'dia') {
      arr.push(Number(optVal));
    } else if (key === 'ano') {
      arr.push(String(optVal));
    } else {
      arr.push(optVal);
    }
  }
  currentFilters[key] = arr;

  // Desconflicto inteligente entre Día y Quincena
  if (key === 'quincena' && currentFilters.dia.length > 0 && currentFilters.quincena.length > 0) {
    const has1Q = currentFilters.quincena.some(q => removeAccents(q).includes("1ra"));
    const has2Q = currentFilters.quincena.some(q => removeAccents(q).includes("2da"));
    if (has1Q && !has2Q) {
      currentFilters.dia = currentFilters.dia.filter(d => Number(d) <= 15);
    } else if (has2Q && !has1Q) {
      currentFilters.dia = currentFilters.dia.filter(d => Number(d) > 15);
    }
  }

  updateMultiSelectTriggerLabel(key);
  if (key === 'ano' || key === 'mes' || key === 'dia') {
    try { updateDatePresetsTriggerBadge(); } catch(e){}
  }
  const searchInput = document.getElementById(`msSearch_${key}`);
  renderMultiSelectOptions(key, searchInput ? searchInput.value : "", keepScroll);
  scheduleRenderCurrentDataState(40);
}

// Alias para compatibilidad
function toggleFilter(key, value) {
  currentPage = 1;
  toggleMultiSelectOption(key, value);
}

// --- BOTONES BORRADOR INDIVIDUALES (RESETEO POR SEGMENTADOR) ---
function resetSingleFilter(key) {
  currentPage = 1;
  if (key === "fechas" || key === "periodo") {
    userHasCustomDateFilter = false;
    const range = dynamicLatestMonthRange.dateFrom ? dynamicLatestMonthRange : computeLatestMonthDateRange(rawDashboardData);
    currentFilters.dateFrom = range.dateFrom;
    currentFilters.dateTo = range.dateTo;
    const df = document.getElementById("dateFrom");
    const dt = document.getElementById("dateTo");
    if (df) df.value = range.dateFrom;
    if (dt) dt.value = range.dateTo;
    selectedPeriodos = { ultimo_mes: true, fechas_previas: false };
    const btnU = document.getElementById("btnUltimoMes");
    const btnF = document.getElementById("btnFechasPrevias");
    if (btnU) btnU.classList.add("active");
    if (btnF) btnF.classList.remove("active");
    currentFilters.periodo = "ultimo_mes";
    currentFilters.ano = [];
    currentFilters.mes = [];
    currentFilters.dia = [];
    currentFilters.quincena = [];
    try { updateDatePresetsPopoverContent(); } catch(e){}
    try { updateDatePresetsTriggerBadge(); } catch(e){}
    fetchDashboardData();
  } else {
    currentFilters[key] = [];
    updateMultiSelectTriggerLabel(key);
    const searchInput = document.getElementById(`msSearch_${key}`);
    if (searchInput) searchInput.value = "";
    renderMultiSelectOptions(key, "");
    renderCurrentDataState();
  }
}

// --- SELECTOR DE PERÍODO (ÚLTIMO MES, FECHAS PREVIAS O AMBOS) ---
function togglePeriodoBtn(type) {
  currentPage = 1;
  const prevPeriodo = currentFilters.periodo;
  if (type === 'ultimo_mes') {
    if (selectedPeriodos.ultimo_mes && !selectedPeriodos.fechas_previas) {
      selectedPeriodos.ultimo_mes = true;
      selectedPeriodos.fechas_previas = true;
      currentFilters.periodo = "ambos";
    } else {
      selectedPeriodos.ultimo_mes = true;
      selectedPeriodos.fechas_previas = false;
      currentFilters.periodo = "ultimo_mes";
    }
  } else if (type === 'fechas_previas') {
    if (selectedPeriodos.fechas_previas && !selectedPeriodos.ultimo_mes) {
      selectedPeriodos.ultimo_mes = true;
      selectedPeriodos.fechas_previas = true;
      currentFilters.periodo = "ambos";
    } else {
      selectedPeriodos.ultimo_mes = false;
      selectedPeriodos.fechas_previas = true;
      currentFilters.periodo = "fechas_previas";
    }
  }

  const btnU = document.getElementById("btnUltimoMes");
  const btnF = document.getElementById("btnFechasPrevias");
  if (btnU) btnU.classList.toggle("active", selectedPeriodos.ultimo_mes);
  if (btnF) btnF.classList.toggle("active", selectedPeriodos.fechas_previas);

  // Al cambiar de período, resetear filtros específicos de fecha para ver todas las opciones del nuevo período
  if (currentFilters.periodo !== prevPeriodo) {
    currentFilters.mes = [];
    currentFilters.dia = [];
    currentFilters.quincena = [];
  }

  fetchDashboardData();
}

function resetFilters() {
  currentPage = 1;
  userHasCustomDateFilter = false;
  const range = dynamicLatestMonthRange.dateFrom ? dynamicLatestMonthRange : computeLatestMonthDateRange(rawDashboardData);
  currentFilters = {
    periodo: "ultimo_mes",
    ano: [],
    mes: [],
    dia: [],
    quincena: [],
    sede: [],
    cencos_medico: [],
    programa: [],
    profesional: [],
    estado_phc: [],
    dateFrom: range.dateFrom,
    dateTo: range.dateTo
  };
  const df = document.getElementById("dateFrom");
  const dt = document.getElementById("dateTo");
  if (df) df.value = range.dateFrom;
  if (dt) dt.value = range.dateTo;

  currentQuickFilter = "all";
  currentQuickFilters.clear();
  isGlobalSelectionActive = false;
  selectedCitasSet.clear();
  document.querySelectorAll(".quick-pill").forEach(p => {
    p.classList.toggle("active", p.dataset.qfilter === "all");
  });

  selectedPeriodos = { ultimo_mes: true, fechas_previas: false };
  const btnU = document.getElementById("btnUltimoMes");
  const btnF = document.getElementById("btnFechasPrevias");
  if (btnU) btnU.classList.add("active");
  if (btnF) btnF.classList.remove("active");

  ['ano', 'mes', 'dia', 'quincena', 'sede', 'programa', 'profesional', 'estado_phc'].forEach(k => {
    updateMultiSelectTriggerLabel(k);
    const sInput = document.getElementById(`msSearch_${k}`);
    if (sInput) sInput.value = "";
    renderMultiSelectOptions(k, "");
  });
  isUserSearching = false;
  const searchInputDetalle = document.getElementById("searchDetalleCitas") || document.getElementById("searchDetalle");
  if (searchInputDetalle) searchInputDetalle.value = "";
  const btnClearSearch = document.getElementById("btnClearSearchDetalle");
  if (btnClearSearch) btnClearSearch.style.display = "none";
  closeAllMultiSelects();
  try { updateDatePresetsPopoverContent(); } catch(e){}
  try { updateDatePresetsTriggerBadge(); } catch(e){}
  fetchDashboardData();
}

// --- BARRA DE CHIPS DE FILTROS ACTIVOS ---
function renderActiveFilterChips() {
  const bar = document.getElementById("activeFiltersBar");
  const container = document.getElementById("chipsContainer");
  if (!bar || !container) return;
  container.innerHTML = "";

  const activeKeys = [
    { key: "sede", label: "Sede" },
    { key: "cencos_medico", label: "Cencos Médico" },
    { key: "profesional", label: "Médico" },
    { key: "programa", label: "Programa" },
    { key: "estado_phc", label: "Estado PHC" },
    { key: "mes", label: "Mes" },
    { key: "dia", label: "Día" },
    { key: "quincena", label: "Quincena" },
    { key: "ano", label: "Año" }
  ];

  let totalActive = 0;

  activeKeys.forEach(item => {
    const list = currentFilters[item.key] || [];
    const totalOpts = (currentFilterOptions[item.key] || []).length;
    if (totalOpts > 0 && list.length >= totalOpts) {
      return;
    }
    list.forEach(val => {
      totalActive++;
      const chip = document.createElement("div");
      chip.className = "chip-badge";
      chip.innerHTML = `<span><strong>${item.label}:</strong> ${val}</span> <i class="fa-solid fa-xmark"></i>`;
      chip.title = `Haz clic para quitar ${item.label}: ${val}`;
      chip.onclick = () => {
        toggleMultiSelectOption(item.key, val);
      };
      container.appendChild(chip);
    });
  });

  bar.style.display = totalActive > 0 ? "flex" : "none";
}

// --- RENDERIZADO TABLA 1: RESUMEN DE SEDES (EXPANSIBLE POR MÉDICO 1:1) ---
let expandedSedes = {};

function renderTblSedes(sedes) {
  if (sedes) currentSedesData = sedes;
  const tbody = document.querySelector("#tblSedes tbody");
  tbody.innerHTML = "";

  let list = [...(currentSedesData || [])];

  const cfg = tableSortConfig.tblSedes;
  if (cfg.colIndex >= 0 && cfg.dir !== 'default') {
    const colInfo = tableColumnKeys.tblSedes[cfg.colIndex];
    if (colInfo) {
      const k = colInfo.key;
      list.sort((a, b) => {
        let valA = a[k], valB = b[k];
        if (typeof valA === 'string') valA = valA.toLowerCase();
        if (typeof valB === 'string') valB = valB.toLowerCase();
        if (valA < valB) return cfg.dir === 'asc' ? -1 : 1;
        if (valA > valB) return cfg.dir === 'asc' ? 1 : -1;
        return 0;
      });
    }
  }

  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="center">No hay datos disponibles</td></tr>';
    return;
  }

  let totPend = 0, totGest = 0, totProg = 0, totSin = 0;

  list.forEach(s => {
    const rowPend = s.pendientes || 0;
    const rowProg = s.en_progreso || 0;
    const rowSin = s.sin_auditar !== undefined ? s.sin_auditar : Math.max(0, rowPend - rowProg);
    totPend += rowPend;
    totGest += (s.gestionadas || 0);
    totProg += rowProg;
    totSin += rowSin;

    const sedeName = s["NOMBRE IPS"];
    const isSelected = (currentFilters.sede || []).some(x => normalizeSedeName(x).toLowerCase().trim() === normalizeSedeName(sedeName).toLowerCase().trim());

    const tr = document.createElement("tr");
    tr.className = "sede-parent-row" + (isSelected ? " row-selected" : "");

    const pctG = rowPend > 0 ? (Math.round(rowProg / rowPend * 1000) / 10) : 0;
    const clampedPct = Math.min(100, Math.max(0, pctG));
    let barColorClass = "prog-red";
    if (clampedPct >= 90) barColorClass = "prog-green";
    else if (clampedPct >= 70) barColorClass = "prog-yellow";

    tr.innerHTML = `
      <td title="${escapeHtml(sedeName)}">
        <span style="margin-right: 5px; display: inline-block;">
          <i class="fa-solid fa-building" style="color: var(--pbi-blue); font-size: 10px;"></i>
        </span>
        <strong>${sedeName}</strong>
      </td>
      <td class="num"><strong>${rowPend.toLocaleString('es-CO')}</strong></td>
      <td class="num">${rowProg.toLocaleString('es-CO')}</td>
      <td class="num">${rowSin.toLocaleString('es-CO')}</td>
      <td class="num">
        <div class="progress-cell-wrapper" title="Avance de gestión: ${pctG}%">
          <span class="progress-val">${pctG}%</span>
          <div class="progress-bar-bg">
            <div class="progress-bar-fill ${barColorClass}" style="width: ${clampedPct}%;"></div>
          </div>
        </div>
      </td>
    `;

    tr.onclick = (e) => {
      toggleFilter("sede", sedeName);
    };

    tbody.appendChild(tr);
  });

  const totPctG = totPend > 0 ? (Math.round(totProg / totPend * 1000) / 10) : 0;
  const clampedTotPct = Math.min(100, Math.max(0, totPctG));
  let totBarColorClass = "prog-red";
  if (clampedTotPct >= 90) totBarColorClass = "prog-green";
  else if (clampedTotPct >= 70) totBarColorClass = "prog-yellow";

  const trTot = document.createElement("tr");
  trTot.style.fontWeight = "bold";
  trTot.style.backgroundColor = "#f1f5f9";
  trTot.innerHTML = `
    <td>Total</td>
    <td class="num"><strong>${totPend.toLocaleString('es-CO')}</strong></td>
    <td class="num">${totProg.toLocaleString('es-CO')}</td>
    <td class="num">${totSin.toLocaleString('es-CO')}</td>
    <td class="num">
      <div class="progress-cell-wrapper" title="Avance total: ${totPctG}%">
        <span class="progress-val">${totPctG}%</span>
        <div class="progress-bar-bg">
          <div class="progress-bar-fill ${totBarColorClass}" style="width: ${clampedTotPct}%;"></div>
        </div>
      </div>
    </td>
  `;
  tbody.appendChild(trTot);
}



// --- FUNCIONES DE COPIADO AL PORTAPAPELES Y NOTIFICACIÓN TOAST ---
function copyDocToClipboard(e, text) {
  if (e) {
    if (typeof e.stopPropagation === "function") e.stopPropagation();
    if (typeof e.preventDefault === "function") e.preventDefault();
    const targetBadge = e.currentTarget || e.target;
    if (targetBadge && targetBadge.classList) {
      targetBadge.classList.add("doc-badge-copied");
      setTimeout(() => targetBadge.classList.remove("doc-badge-copied"), 1000);
    }
  }
  if (!text || text === "N/A") return;

  const strText = String(text).trim();
  let copied = false;

  // 1. Intento síncrono inmediato con execCommand:
  // En iframes restringidos (como SharePoint), el Clipboard API asíncrono suele estar bloqueado por Permissions Policy.
  // execCommand ejecutado de forma síncrona dentro del clic del usuario tiene permiso en todos los navegadores.
  try {
    const ta = document.createElement("textarea");
    ta.value = strText;
    ta.style.position = "fixed";
    ta.style.top = "0";
    ta.style.left = "-9999px";
    ta.style.opacity = "0";
    ta.style.pointerEvents = "none";
    ta.setAttribute("readonly", "");
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, 99999);
    copied = document.execCommand("copy");
    document.body.removeChild(ta);
  } catch (err) {
    copied = false;
  }

  if (copied) {
    showToast(`📋 Cédula ${strText} copiada al portapapeles`);
    return;
  }

  // 2. Si execCommand no tuvo éxito, intentar navigator.clipboard si está disponible
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(strText)
      .then(() => {
        showToast(`📋 Cédula ${strText} copiada al portapapeles`);
      })
      .catch((err) => {
        console.warn("Copiado por clipboard bloqueado en el iframe:", err);
        promptCopyFallback(strText);
      });
  } else {
    promptCopyFallback(strText);
  }
}

function promptCopyFallback(text) {
  try {
    window.prompt("Copie el número de cédula con Ctrl+C y presione Enter:", text);
    showToast(`📋 Cédula ${text}`);
  } catch (ex) {
    showToast(`📋 Cédula ${text}`);
  }
}

function showToast(msg) {
  let toast = document.querySelector(".toast-notification");
  if (toast) toast.remove();

  toast = document.createElement("div");
  toast.className = "toast-notification";
  toast.innerHTML = `<i class="fa-solid fa-circle-check" style="color: #4ade80; font-size: 15px;"></i> <span>${msg}</span>`;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transition = "opacity 0.3s ease";
    setTimeout(() => { if (toast.parentNode) toast.remove(); }, 300);
  }, 2500);
}

// --- RENDERIZADO TABLA 2: CITAS POR MÉDICO ---
function renderTblMedicos(medicos) {
  if (medicos) currentMedicosData = medicos;
  const tbody = document.querySelector("#tblMedicos tbody");
  tbody.innerHTML = "";

  let list = [...(currentMedicosData || [])];

  const cfg = tableSortConfig.tblMedicos;
  if (cfg.colIndex >= 0 && cfg.dir !== 'default') {
    const colInfo = tableColumnKeys.tblMedicos[cfg.colIndex];
    if (colInfo) {
      const k = colInfo.key;
      list.sort((a, b) => {
        let valA = a[k], valB = b[k];
        if (typeof valA === 'string') valA = valA.toLowerCase();
        if (typeof valB === 'string') valB = valB.toLowerCase();
        if (valA < valB) return cfg.dir === 'asc' ? -1 : 1;
        if (valA > valB) return cfg.dir === 'asc' ? 1 : -1;
        return 0;
      });
    }
  }

  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="center">No hay datos de médicos</td></tr>';
    return;
  }

  const selectedProfSet = new Set((currentFilters.profesional || []).map(x => String(x).toLowerCase().trim()));
  const maxPendientes = Math.max(1, ...list.map(x => x.pendientes || 0));
  const htmlRows = [];
  const len = list.length;
  for (let i = 0; i < len; i++) {
    const m = list[i];
    const profName = m["NOMBRE PROFESIONAL"] || "Desconocido";
    const isSelected = selectedProfSet.has(String(profName).toLowerCase().trim());
    const docCed = (userCedulaMap && userCedulaMap[profName]) || m.identificacion || "N/A";
    const estado = m.estado_medico || (userActivoMap && (userActivoMap[docCed] || userActivoMap[profName] || userActivoMap[toNomPropio(profName)])) || "Inactivo";
    const isActivo = estado === "Activo" || estado === "SI";
    const estadoBadge = isActivo 
      ? `<span class="badge-status-activo" title="Profesional actualmente activo en la institución"><i class="fa-solid fa-circle-check"></i> Activo</span>`
      : `<span class="badge-status-inactivo" title="Profesional inactivo o retirado"><i class="fa-solid fa-user-xmark"></i> Inactivo</span>`;
    htmlRows.push(`
      <tr class="${isSelected ? 'row-selected' : ''}" data-prof="${escapeHtml(profName)}">
        <td class="col-medico-prof">${escapeHtml(profName)}</td>
        <td class="col-medico-doc" style="user-select: text;">
          <span class="doc-badge" title="Haz clic para copiar cédula del médico" data-doc="${escapeHtml(docCed)}">
            ${escapeHtml(docCed)} <i class="fa-regular fa-copy"></i>
          </span>
        </td>
        <td class="col-medico-sede">${escapeHtml(m["NOMBRE IPS"] || "")}</td>
        <td class="col-medico-estado">${estadoBadge}</td>
        <td class="num col-medico-pend">
          <strong>${m.pendientes.toLocaleString('es-CO')}</strong>
        </td>
      </tr>
    `);
  }
  tbody.innerHTML = htmlRows.join("");

  // Manejador delegado para evitar crear miles de event listeners
  if (!tbody._delegatedClicks) {
    tbody.addEventListener("click", (e) => {
      const badge = e.target.closest(".doc-badge");
      if (badge) {
        const docText = badge.getAttribute("data-doc");
        copyDocToClipboard(e, docText);
        return;
      }
      const tr = e.target.closest("tr[data-prof]");
      if (tr) {
        const prof = tr.getAttribute("data-prof");
        if (prof) toggleFilter("profesional", prof);
      }
    });
    tbody._delegatedClicks = true;
  }
}



// --- RENDERIZADO ÁRBOL DE PENDIENTES POR FECHA (CONTRAÍDOS POR DEFECTO Y SCROLLABLE) ---
function renderTreeView(fechasTree, totalPendientes) {
  const container = document.getElementById("treeViewContainer");
  container.innerHTML = "";

  if (!fechasTree || fechasTree.length === 0) {
    container.innerHTML = '<div class="tree-total-box"><span>No hay datos por fecha</span></div>';
    return;
  }

  const monthsBox = document.createElement("div");
  monthsBox.className = "tree-months-wrapper";

  fechasTree.forEach(mObj => {
    const mesName = mObj.mes;
    const totalMes = mObj.total_pendientes;
    const isMesActive = (currentFilters.mes || []).some(m => String(m).toLowerCase().trim() === mesName.toLowerCase().trim());

    const isExpanded = expandedMonths[mesName] === true || isMesActive;

    const card = document.createElement("div");
    card.className = "tree-month-card" + (isMesActive ? " active-filter" : "");

    const header = document.createElement("div");
    header.className = "tree-month-header";
    header.innerHTML = `
      <div class="tree-month-title">
        <div class="tree-toggle-btn">
          <i class="fa-solid ${isExpanded ? 'fa-minus' : 'fa-plus'}"></i>
        </div>
        <span>${mesName}</span>
      </div>
      <span class="tree-month-badge">${totalMes.toLocaleString('es-CO')}</span>
    `;

    header.querySelector(".tree-toggle-btn").onclick = (e) => {
      e.stopPropagation();
      expandedMonths[mesName] = !isExpanded;
      renderTreeView(fechasTree, totalPendientes);
    };

    header.onclick = () => {
      toggleMultiSelectOption("mes", mesName);
    };

    card.appendChild(header);

    const daysList = document.createElement("div");
    daysList.className = "tree-days-list" + (isExpanded ? " open" : "");

    if (isExpanded) {
      mObj.dias.forEach(d => {
        const isDayActive = (currentFilters.dia || []).some(x => String(x) === String(d.dia_num));
        const dayRow = document.createElement("div");
        dayRow.className = "tree-day-row" + (isDayActive ? " active-day" : "");
        dayRow.innerHTML = `
          <span><i class="fa-regular fa-calendar"></i> Día ${d.dia_num} (${d.fecha_fmt})</span>
          <span class="tree-day-badge">${d.pendientes.toLocaleString('es-CO')}</span>
        `;
        dayRow.onclick = (e) => {
          e.stopPropagation();
          if (fechasTree.length > 1 && (!currentFilters.mes || currentFilters.mes.length === 0) && !isDayActive) {
            currentFilters.mes = [mesName];
            updateMultiSelectTriggerLabel("mes");
            const sInput = document.getElementById("msSearch_mes");
            renderMultiSelectOptions("mes", sInput ? sInput.value : "");
          }
          toggleMultiSelectOption("dia", d.dia_num);
        };
        daysList.appendChild(dayRow);
      });
    }

    card.appendChild(daysList);
    monthsBox.appendChild(card);
  });

  container.appendChild(monthsBox);

  const totalBox = document.createElement("div");
  totalBox.className = "tree-total-box";
  totalBox.innerHTML = `
    <span>Total</span>
    <strong>${totalPendientes.toLocaleString('es-CO')}</strong>
  `;
  container.appendChild(totalBox);
}


// --- BUSCADOR Y PAGINACIÓN ---
let isUserSearching = false;

function parseDateTime(dStr, hStr) {
  if (!dStr) return 0;
  const parts = dStr.split("/");
  let timeStr = hStr || "00:00:00";
  if (parts.length === 3) {
    return new Date(`${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}T${timeStr}`).getTime() || 0;
  }
  return new Date(`${dStr} ${timeStr}`).getTime() || 0;
}

let _searchDebounceTimer = null;
function onSearchInput() {
  currentPage = 1;
  const input = document.getElementById("searchDetalleCitas") || document.getElementById("searchDetalle");
  const val = input ? input.value.trim() : "";
  isUserSearching = (val.length > 0);
  const btnClear = document.getElementById("btnClearSearchDetalle");
  if (btnClear) {
    btnClear.style.display = isUserSearching ? "inline-flex" : "none";
  }
  if (_searchDebounceTimer) clearTimeout(_searchDebounceTimer);
  _searchDebounceTimer = setTimeout(() => {
    applyClientSearchAndPaginate();
  }, 250);
}

function clearSearchDetalle() {
  if (_searchDebounceTimer) clearTimeout(_searchDebounceTimer);
  isUserSearching = false;
  const input = document.getElementById("searchDetalleCitas") || document.getElementById("searchDetalle");
  if (input) {
    input.value = "";
    input.focus();
  }
  const btnClear = document.getElementById("btnClearSearchDetalle");
  if (btnClear) {
    btnClear.style.display = "none";
  }
  currentPage = 1;
  applyClientSearchAndPaginate();
}

function applyClientSearchAndPaginate() {
  const input = document.getElementById("searchDetalleCitas") || document.getElementById("searchDetalle");

  // Si el usuario no está buscando activamente (o tras recargar la página),
  // limpiamos cualquier valor restaurado automáticamente por el navegador
  if (!isUserSearching) {
    if (input && input.value) {
      input.value = "";
    }
    const btnClear = document.getElementById("btnClearSearchDetalle");
    if (btnClear) btnClear.style.display = "none";
  }

  const query = (isUserSearching && input) ? removeAccents(input.value.trim()) : "";
  if (!query) {
    filteredDetalleData = [...currentDetalleData];
  } else {
    filteredDetalleData = currentDetalleData.filter(item =>
      ((item.paciente && removeAccents(item.paciente)) || "").includes(query) ||
      (item.identificacion && String(item.identificacion).includes(query)) ||
      (item._profNorm !== undefined ? item._profNorm : removeAccents(item.profesional || "")).includes(query) ||
      (item._sedeNorm !== undefined ? item._sedeNorm : removeAccents(item.sede || "")).includes(query) ||
      (item._progNorm !== undefined ? item._progNorm : removeAccents(item.programa || "")).includes(query) ||
      (item._phcNorm !== undefined ? item._phcNorm : removeAccents(item.estado_phc || "")).includes(query)
    );
  }

  const totalPages = Math.max(1, Math.ceil(filteredDetalleData.length / pageSize));
  if (currentPage > totalPages || currentPage < 1) {
    currentPage = 1;
  }

  const cfg = tableSortConfig.tblDetalle;
  if (cfg.colIndex >= 0 && cfg.dir !== 'default') {
    const colInfo = tableColumnKeys.tblDetalle[cfg.colIndex];
    if (colInfo) {
      const k = colInfo.key;
      const isAsc = cfg.dir === 'asc';
      if (colInfo.type === 'date') {
        filteredDetalleData.sort((a, b) => {
          const tA = (a.dt_val !== undefined ? a.dt_val : (a._dtVal !== undefined ? a._dtVal : (a._dtVal = parseDateTime(a.fecha, a.hora))));
          const tB = (b.dt_val !== undefined ? b.dt_val : (b._dtVal !== undefined ? b._dtVal : (b._dtVal = parseDateTime(b.fecha, b.hora))));
          return isAsc ? (tA - tB) : (tB - tA);
        });
      } else if (colInfo.type === 'number') {
        filteredDetalleData.sort((a, b) => {
          const nA = Number(a[k]) || 0;
          const nB = Number(b[k]) || 0;
          return isAsc ? (nA - nB) : (nB - nA);
        });
      } else {
        const normProp = k === 'profesional' ? '_profNorm' : (k === 'sede' ? '_sedeNorm' : (k === 'programa' ? '_progNorm' : (k === 'cencos_medico' ? '_cencosNorm' : null)));
        filteredDetalleData.sort((a, b) => {
          let valA = normProp ? (a[normProp] || '') : (a[k] ? String(a[k]).toLowerCase() : '');
          let valB = normProp ? (b[normProp] || '') : (b[k] ? String(b[k]).toLowerCase() : '');
          if (valA < valB) return isAsc ? -1 : 1;
          if (valA > valB) return isAsc ? 1 : -1;
          return 0;
        });
      }
    }
  } else {
    // Ordenamiento por fecha/hora descendente instantáneo numérico O(N log N) (menos de 5ms para 23,000 filas)
    filteredDetalleData.sort((a, b) => {
      const tA = (a.dt_val !== undefined ? a.dt_val : (a._dtVal !== undefined ? a._dtVal : (a._dtVal = parseDateTime(a.fecha, a.hora))));
      const tB = (b.dt_val !== undefined ? b.dt_val : (b._dtVal !== undefined ? b._dtVal : (b._dtVal = parseDateTime(b.fecha, b.hora))));
      return tB - tA;
    });
  }

  renderTblDetallePage();
}


function updateBulkActionButton() {
  const btnBulk = document.getElementById("btnBulkAudit");
  const countSpan = document.getElementById("bulkSelectedCount");
  const count = selectedCitasSet.size;
  if (countSpan) countSpan.innerText = count;
  if (btnBulk) {
    if (count > 0) {
      btnBulk.style.display = "inline-flex";
    } else {
      btnBulk.style.display = "none";
    }
  }
}

function updateGlobalSelectionBanner() {
  const banner = document.getElementById("globalSelectionBanner");
  if (!banner) return;

  const total = filteredDetalleData ? filteredDetalleData.length : 0;
  const startIdx = (currentPage - 1) * pageSize;
  const endIdx = Math.min(startIdx + pageSize, total);
  const pageItems = (filteredDetalleData && total > 0) ? filteredDetalleData.slice(startIdx, endIdx) : [];
  const checkedInPage = (pageItems.length > 0 && selectedCitasSet.size > 0)
    ? pageItems.filter(item => selectedCitasSet.has(String(item.id_cita))).length
    : 0;

  if (isGlobalSelectionActive && total > 0 && selectedCitasSet.size > 0) {
    banner.style.display = "flex";
    banner.innerHTML = `
      <span><i class="fa-solid fa-check-double"></i> <strong>Todas las ${total.toLocaleString('es-CO')} citas</strong> que coinciden con los filtros están seleccionadas para auditoría masiva.</span>
      <button type="button" class="btn-clear-selection" onclick="clearGlobalSelection()">Cancelar selección</button>
    `;
  } else if (pageItems.length > 0 && checkedInPage === pageItems.length && total > pageItems.length && selectedCitasSet.size > 0) {
    banner.style.display = "flex";
    banner.innerHTML = `
      <span><i class="fa-solid fa-circle-check"></i> Se han seleccionado las <strong>${pageItems.length}</strong> citas de esta página.</span>
      <button type="button" class="btn-select-all-global" onclick="selectAllFilteredCitasGlobal()">
        Seleccionar las <strong>${total.toLocaleString('es-CO')}</strong> citas que coinciden con los filtros actuales
      </button>
      <button type="button" class="btn-clear-selection" onclick="clearGlobalSelection()">Cancelar</button>
    `;
  } else {
    banner.style.display = "none";
  }
}

function toggleSelectAllDetalle(checked) {
  const total = filteredDetalleData.length;
  const startIdx = (currentPage - 1) * pageSize;
  const endIdx = Math.min(startIdx + pageSize, total);
  const pageItems = filteredDetalleData.slice(startIdx, endIdx);

  pageItems.forEach(item => {
    const id = String(item.id_cita);
    if (checked) {
      selectedCitasSet.add(id);
    } else {
      selectedCitasSet.delete(id);
    }
  });

  if (!checked) {
    isGlobalSelectionActive = false;
  }

  renderTblDetallePage();
}

function onRowCheckChange(idCita, checked) {
  const id = String(idCita);
  if (checked) {
    selectedCitasSet.add(id);
  } else {
    selectedCitasSet.delete(id);
    isGlobalSelectionActive = false;
  }

  const tr = document.querySelector(`.row-check[data-id="${id}"]`)?.closest("tr");
  if (tr) {
    if (checked) tr.classList.add("row-selected");
    else tr.classList.remove("row-selected");
  }

  const checkAll = document.getElementById("checkAllDetalle");
  if (checkAll) {
    const total = filteredDetalleData.length;
    const startIdx = (currentPage - 1) * pageSize;
    const endIdx = Math.min(startIdx + pageSize, total);
    const pageItems = filteredDetalleData.slice(startIdx, endIdx);
    const checkedCount = pageItems.filter(item => selectedCitasSet.has(String(item.id_cita))).length;

    if (pageItems.length > 0 && checkedCount === pageItems.length) {
      checkAll.checked = true;
      checkAll.indeterminate = false;
    } else if (checkedCount > 0) {
      checkAll.checked = false;
      checkAll.indeterminate = true;
    } else {
      checkAll.checked = false;
      checkAll.indeterminate = false;
    }
  }

  updateBulkActionButton();
  updateGlobalSelectionBanner();
}

function renderTblDetallePage() {
  const tbody = document.querySelector("#tblDetalle tbody");
  tbody.innerHTML = "";

  const total = filteredDetalleData.length;

  if (total === 0) {
    tbody.innerHTML = '<tr><td colspan="12" class="center">No se encontraron historias pendientes que coincidan con los filtros</td></tr>';
    document.getElementById("pageInfo").innerText = "Mostrando 0 de 0 (Página 0 de 0)";
    document.getElementById("currentPageNum").innerText = "0 de 0";
    document.getElementById("btnPrevPage").disabled = true;
    document.getElementById("btnNextPage").disabled = true;
    const checkAll = document.getElementById("checkAllDetalle");
    if (checkAll) {
      checkAll.checked = false;
      checkAll.indeterminate = false;
    }
    updateBulkActionButton();
    updateGlobalSelectionBanner();
    return;
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (currentPage > totalPages || currentPage < 1) {
    currentPage = 1;
  }

  const startIdx = (currentPage - 1) * pageSize;
  const endIdx = Math.min(startIdx + pageSize, total);
  const pageItems = filteredDetalleData.slice(startIdx, endIdx);

  const frag = document.createDocumentFragment();
  const searchInputEl = document.getElementById("searchDetalleCitas") || document.getElementById("searchDetalle");
  const currentSearchTerm = isUserSearching && searchInputEl ? searchInputEl.value.trim() : "";
  pageItems.forEach(item => {
    const tr = document.createElement("tr");

    const isChecked = selectedCitasSet.has(String(item.id_cita));
    if (isChecked) {
      tr.classList.add("row-selected");
    }

    let badgeClass = "badge-grey";
    const st = (item.estado_fb || "").toLowerCase();
    if (st.includes("cerrada") || st.includes("atendido")) badgeClass = "badge-green";
    else if (st.includes("gestión") || st.includes("progreso") || st.includes("inasistencia") || st.includes("error") || st.includes("novedad")) badgeClass = "badge-yellow";
    else if (st.includes("reagendado")) badgeClass = "badge-blue";

    const isAudited = !!(item.estado_fb && item.estado_fb !== "Sin Auditar" && item.estado_fb !== "Sin Gestión");
    const btnText = isAudited ? "Editar" : "Auditar";
    const btnIcon = isAudited ? "fa-pen-to-square" : "fa-user-check";

    let phcBadgeClass = "badge-blue";
    let phcRaw = item.estado_phc || item.Estado_PHC || "Confirmada";
    let phcText = String(phcRaw).trim();
    if (!phcText || phcText.toLowerCase() === "sin registro") {
      phcText = "Confirmada";
    }
    const phcLower = phcText.toLowerCase();
    if (phcLower.includes("confirmada")) phcBadgeClass = "badge-blue";
    else if (phcLower.includes("progreso")) phcBadgeClass = "badge-yellow";
    else if (phcLower.includes("pendiente")) phcBadgeClass = "badge-blue";
    else if (phcLower.includes("cerrada") || phcLower.includes("atendido") || phcLower.includes("finalizada")) phcBadgeClass = "badge-green";
    else if (phcLower.includes("inasistencia") || phcLower.includes("bloqueada") || phcLower.includes("error")) phcBadgeClass = "badge-red";
    else if (phcLower.includes("novedad") || phcLower.includes("asistida")) phcBadgeClass = "badge-orange";
    else phcBadgeClass = "badge-blue";

    tr.innerHTML = `
      <td class="center col-checkbox" style="width: 28px; min-width: 28px; padding: 4px !important;">
        <input type="checkbox" class="table-checkbox row-check" data-id="${item.id_cita}" ${isChecked ? 'checked' : ''} onchange="onRowCheckChange('${item.id_cita}', this.checked)">
      </td>
      <td class="center col-fecha" style="white-space: nowrap;">${item.fecha}</td>
      <td class="col-hora">${item.hora}</td>
      <td class="col-sede">${isUserSearching ? highlightSearchMatch(item.sede, currentSearchTerm) : escapeHtml(item.sede || "")}</td>
      <td class="col-doc">${item.doc}</td>
      <td class="col-identificacion" style="user-select: text;">
        <span class="doc-badge" title="Haz clic para copiar documento del paciente" onclick="copyDocToClipboard(event, '${item.identificacion}')">
          ${isUserSearching ? highlightSearchMatch(item.identificacion, currentSearchTerm) : escapeHtml(item.identificacion || "")} <i class="fa-regular fa-copy"></i>
        </span>
      </td>
      <td class="col-paciente"><strong>${isUserSearching ? highlightSearchMatch(item.paciente, currentSearchTerm) : escapeHtml(item.paciente || "")}</strong></td>
      <td class="col-programa">
        <div>${isUserSearching ? highlightSearchMatch(item.programa || "", currentSearchTerm) : escapeHtml(item.programa || "")}</div>
        ${item.cambio_servicio && item.cup_phc ? `<span class="badge-subtle-tag badge-code-change" title="Atendido en PHC con CUP: ${escapeHtml(item.cup_phc)}"><i class="fa-solid fa-tag"></i> PHC: ${escapeHtml(item.cup_phc)}</span>` : ''}
      </td>
      <td class="col-profesional">${isUserSearching ? highlightSearchMatch(item.profesional, currentSearchTerm) : escapeHtml(item.profesional || "")}</td>
      <td class="center col-estado-phc"><span class="status-badge ${phcBadgeClass}">${phcText}</span></td>
      <td class="center col-accion">
        <button class="btn-action" onclick="openFeedbackModal('${item.id_cita}')">
          <i class="fa-solid ${btnIcon}"></i> ${btnText}
        </button>
        ${(() => {
          const lRec = (localFeedbackStore && localFeedbackStore[String(item.id_cita)]) || {};
          let allAuds = [];
          if (Array.isArray(item.historial)) allAuds.push(...item.historial);
          if (Array.isArray(lRec.historial)) allAuds.push(...lRec.historial);
          if (lRec.auditor || lRec.estado_phc) allAuds.push(lRec);
          else if (item.auditor_fb) allAuds.push({ auditor: item.auditor_fb, fecha_gestion: item.fecha_fb, estado_phc: item.estado_phc, nota_aclaratoria: item.nota_aclaratoria });
          
          const seen = new Set();
          const unique = [];
          allAuds.forEach(a => {
            const k = `${a.auditor || ''}|${a.fecha_gestion || ''}|${a.estado_phc || ''}`;
            if (k.length > 2 && !seen.has(k)) { seen.add(k); unique.push(a); }
          });
          
          if (unique.length > 1) {
            const lastA = unique[unique.length - 1];
            return `<div class="badge-reaudit-count" title="Historia auditada ${unique.length} veces. Última gestión: ${escapeHtml(lastA.auditor || '')} (${escapeHtml(lastA.fecha_gestion || '')})"><i class="fa-solid fa-clock-rotate-left"></i> Re-auditada (${unique.length})</div>`;
          } else if (unique.length === 1 || isAudited) {
            const a = unique[0] || {};
            return `<div class="badge-single-audit" title="Auditada por: ${escapeHtml(a.auditor || item.auditor_fb || 'Auditor')} (${escapeHtml(a.fecha_gestion || item.fecha_fb || '')})"><i class="fa-solid fa-check"></i> Auditada</div>`;
          }
          return `<div style="font-size:10px; color:#94a3b8; margin-top:2px;">Sin auditar</div>`;
        })()}
      </td>
    `;

    frag.appendChild(tr);
  });
  tbody.appendChild(frag);

  applyColumnVisibility();

  const checkAll = document.getElementById("checkAllDetalle");
  if (checkAll) {
    const checkedCount = pageItems.filter(item => selectedCitasSet.has(String(item.id_cita))).length;
    if (pageItems.length > 0 && checkedCount === pageItems.length) {
      checkAll.checked = true;
      checkAll.indeterminate = false;
    } else if (checkedCount > 0) {
      checkAll.checked = false;
      checkAll.indeterminate = true;
    } else {
      checkAll.checked = false;
      checkAll.indeterminate = false;
    }
  }

  // Actualizar banner de selección global
  updateGlobalSelectionBanner();

  updateBulkActionButton();

  document.getElementById("pageInfo").innerText = `Mostrando ${startIdx + 1} - ${endIdx} de ${total.toLocaleString('es-CO')} (Página ${currentPage} de ${totalPages})`;
  document.getElementById("currentPageNum").innerText = `${currentPage} de ${totalPages}`;
  document.getElementById("btnPrevPage").disabled = currentPage === 1;
  document.getElementById("btnNextPage").disabled = currentPage >= totalPages;
}


function changePage(delta) {
  const total = filteredDetalleData.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  currentPage = Math.min(Math.max(1, currentPage + delta), totalPages);
  renderTblDetallePage();
}

// --- RENDERIZADO DE LOS 3 GRÁFICOS (REPRESENTACIÓN 1:1 CON POWERBI) ---
function getChartPlugins() {
  if (typeof ChartDataLabels !== 'undefined') {
    try {
      if (typeof Chart !== 'undefined' && Chart.register) {
        Chart.register(ChartDataLabels);
      }
    } catch (e) { }
    return [ChartDataLabels];
  }
  return [];
}

function formatChartProgramLabel(label, maxLen = 22) {
  if (!label) return '';
  label = String(label).trim();
  if (label.length <= maxLen) return label;
  const words = label.split(' ');
  const lines = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!cur) {
      cur = w;
    } else if ((cur + ' ' + w).length <= maxLen) {
      cur += ' ' + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.length > 1 ? lines : lines[0];
}

function renderChartProgramas(progData) {
  const canvas = document.getElementById("chartProgramas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (chartProgramasInst) chartProgramasInst.destroy();

  if (!progData || progData.length === 0) return;

  const allProgs = progData;
  const labels = allProgs.map(p => p.PROGRAMA);
  const dataVals = allProgs.map(p => p.count);

  const wrapper = document.getElementById("chartProgramasWrapper");
  if (wrapper) {
    const calcHeight = Math.max(320, allProgs.length * 38);
    wrapper.style.height = `${calcHeight}px`;
    canvas.style.height = `${calcHeight}px`;
  }

  chartProgramasInst = new Chart(ctx, {
    type: 'bar',
    plugins: getChartPlugins(),
    data: {
      labels: labels,
      datasets: [{
        label: 'Pendientes',
        data: dataVals,
        backgroundColor: '#0078d4',
        borderColor: '#005a9e',
        borderWidth: 1,
        borderRadius: 4,
        barThickness: 18
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      layout: {
        padding: { right: 75, top: 8, bottom: 14, left: 15 }
      },
      plugins: {
        legend: { display: false },
        datalabels: {
          display: true,
          anchor: 'end',
          align: 'end',
          clip: false,
          color: currentTheme === 'dark' ? '#f1f5f9' : '#0f172a',
          font: { weight: 'bold', size: 10.5 },
          formatter: (v) => (typeof v === 'number' ? v.toLocaleString('es-CO') : v)
        }
      },

      onClick: (e, activeElements) => {
        if (activeElements.length > 0) {
          const index = activeElements[0].index;
          const clickedProg = allProgs[index].PROGRAMA;
          toggleFilter("programa", clickedProg);
        }
      },

      scales: {
        x: {
          grace: '30%',
          grid: { display: false },
          ticks: { display: false }
        },
        y: {
          grid: { display: false },
          afterFit: function (axis) {
            if (axis.width < 195) {
              axis.width = 195;
            }
          },
          ticks: {
            autoSkip: false,
            color: currentTheme === 'dark' ? '#cbd5e1' : '#1e293b',
            font: { size: 9.5, weight: '600' },
            padding: 8,
            callback: function (val) {
              const label = this.getLabelForValue(val);
              return formatChartProgramLabel(label);
            }
          }
        }
      }
    }
  });

}

function renderChartSedesPct(sedesData) {
  const canvas = document.getElementById("chartSedesPct");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (chartSedesPctInst) chartSedesPctInst.destroy();

  if (!sedesData || sedesData.length === 0) return;

  // Mostrar todas las sedes con citas pendientes, ordenadas de mayor a menor
  const list = [...sedesData].filter(s => (s.pendientes || 0) > 0);
  list.sort((a, b) => (b.pendientes || 0) - (a.pendientes || 0));

  const wrapper = document.getElementById("wrapperChartSedesPct");
  if (wrapper) {
    const calcHeight = Math.max(340, list.length * 28);
    wrapper.style.height = `${calcHeight}px`;
    canvas.style.height = `${calcHeight}px`;
  }

  const labels = list.map(s => normalizeSedeName(s["NOMBRE IPS"] || s.sede || "Desconocida"));
  const dataVals = list.map(s => s.pendientes || 0);

  chartSedesPctInst = new Chart(ctx, {
    type: 'bar',
    plugins: getChartPlugins(),
    data: {
      labels: labels,
      datasets: [{
        label: 'Citas Pendientes',
        data: dataVals,
        backgroundColor: currentTheme === 'dark' ? '#38bdf8' : '#0284c7',
        borderColor: currentTheme === 'dark' ? '#0284c7' : '#0369a1',
        borderWidth: 1,
        borderRadius: 4,
        barPercentage: 0.72,
        categoryPercentage: 0.85
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      layout: {
        padding: { left: 14, right: 45, top: 4, bottom: 12 }
      },
      plugins: {
        legend: { display: false },
        datalabels: {
          display: true,
          anchor: 'end',
          align: 'end',
          offset: 6,
          clip: false,
          color: currentTheme === 'dark' ? '#f1f5f9' : '#0f172a',
          font: { weight: 'bold', size: 10 },
          formatter: (v) => (typeof v === 'number' ? v.toLocaleString('es-CO') : v)
        },
        tooltip: {
          callbacks: {
            title: (contexts) => contexts.length ? labels[contexts[0].dataIndex] : '',
            label: (context) => ` ⏳ Citas Pendientes: ${Number(context.raw).toLocaleString('es-CO')}`
          }
        }
      },
      onClick: (e, activeElements) => {
        if (activeElements.length > 0) {
          const index = activeElements[0].index;
          const clickedSede = labels[index];
          toggleFilter("sede", clickedSede);
        }
      },
      scales: {
        x: {
          grid: { color: currentTheme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)' },
          ticks: {
            color: currentTheme === 'dark' ? '#cbd5e1' : '#1e293b',
            font: { size: 9.5 }
          }
        },
        y: {
          grid: { display: false },
          afterFit: function (axis) {
            if (axis.width < 145) {
              axis.width = 145;
            }
          },
          ticks: {
            color: currentTheme === 'dark' ? '#cbd5e1' : '#1e293b',
            font: { size: 9.5, weight: '600' },
            padding: 6
          }
        }
      }
    }
  });
}

function renderChartMeses(mesesData) {
  const canvas = document.getElementById("chartMeses");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (chartMesesInst) chartMesesInst.destroy();

  if (!mesesData || mesesData.length === 0) return;

  const labels = mesesData.map(m => m["Nombre del mes"]);
  const pendientesVals = mesesData.map(m => m.pendientes);
  const pctVals = mesesData.map(m => m.pct_pendientes);

  chartMesesInst = new Chart(ctx, {
    type: 'bar',
    plugins: getChartPlugins(),
    data: {
      labels: labels,
      datasets: [
        {
          type: 'bar',
          label: 'Historias pendientes',
          data: pendientesVals,
          backgroundColor: '#0078d4',
          borderColor: '#005a9e',
          borderWidth: 1,
          borderRadius: 3,
          barPercentage: 0.45,
          categoryPercentage: 0.6,
          datalabels: {
            display: true,
            anchor: 'end',
            align: 'top',
            clip: false,
            color: '#0f172a',
            font: { weight: 'bold', size: 11 },
            formatter: (v) => (typeof v === 'number' ? v.toLocaleString('es-CO') : v)
          }
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: {
        padding: { top: 35, right: 25, bottom: 10, left: 10 }
      },
      plugins: {
        legend: {
          display: false
        },
        datalabels: {
          display: true
        }
      },
      onClick: (e, activeElements) => {
        if (activeElements.length > 0) {
          const index = activeElements[0].index;
          const clickedMes = labels[index];
          toggleFilter("mes", clickedMes);
        }
      },
      scales: {
        y: {
          type: 'linear',
          display: false,
          grace: '35%'
        },
        x: {
          grid: { display: false },
          ticks: {
            color: '#1e293b',
            font: { size: 10.5, weight: '600' }
          }
        }
      }
    }
  });
}





function onAuditorComboInput() {
  const input = document.getElementById("modalAuditorInput");
  const dropdown = document.getElementById("dropdownModalAuditor");
  if (!input || !dropdown) return;

  const val = removeAccents(input.value.toLowerCase().trim());
  const list = rawComboOptions.auditores || rawComboOptions.profesionales || [];

  const filtered = val
    ? list.filter(item => removeAccents(item.toLowerCase()).includes(val)).slice(0, 25)
    : list.slice(0, 30);


  if (filtered.length === 0) {
    dropdown.style.display = "none";
    return;
  }

  dropdown.innerHTML = "";
  filtered.forEach(item => {
    const div = document.createElement("div");
    div.className = "combo-item";
    div.innerText = item;
    div.style.padding = "6px 10px";
    div.style.cursor = "pointer";
    div.style.fontSize = "12px";
    div.style.color = "#1e293b";
    div.onmouseenter = () => { div.style.backgroundColor = "#e2e8f0"; };
    div.onmouseleave = () => { div.style.backgroundColor = "#ffffff"; };
    div.onclick = (e) => {
      e.stopPropagation();
      input.value = item;
      dropdown.style.display = "none";
      try { localStorage.setItem("agendaweb_last_auditor_name", item); } catch (ex) { }
    };
    dropdown.appendChild(div);
  });

  dropdown.style.display = "block";
}

function onAuditorComboFocus() {
  onAuditorComboInput();
}

function clearAuditorCombo() {
  const input = document.getElementById("modalAuditorInput");
  const dropdown = document.getElementById("dropdownModalAuditor");
  if (input) input.value = "";
  if (dropdown) dropdown.style.display = "none";
}

// --- MODALES ---

function openFeedbackModal(idCita) {
  const strId = String(idCita);
  let item = getCitaFromActiveMap(strId) || currentDetalleData.find(d => String(d.id_cita) === strId);
  if (!item && localFeedbackStore && localFeedbackStore[strId]) {
    const fbCheck = localFeedbackStore[strId];
    if (fbCheck && isResolvedAuditState(fbCheck.estado, fbCheck.estado_phc)) {
      alert("Esta historia clínica ya fue cerrada y finalizada en PHC (" + (fbCheck.estado || "Cerrada") + "). No admite nuevas auditorías.");
      return;
    }
    const fb = localFeedbackStore[strId];
    item = {
      id_cita: strId,
      paciente: fb.paciente || "Paciente Registrado",
      doc: fb.doc || "CC",
      identificacion: fb.identificacion || fb.id_profesional || "",
      fecha: fb.fecha_cita || "",
      hora: fb.hora_cita || "",
      sede: fb.sede || "",
      profesional: fb.nombre_profesional || "",
      cedula_profesional: fb.id_profesional || "",
      programa: fb.programa || "",
      estado_phc: fb.estado_phc || "",
      estado_fb: fb.estado || "",
      nota_aclaratoria: fb.nota_aclaratoria || "",
      observacion_fb: fb.observacion || ""
    };
  }
  if (!item) return;

  // Las historias cerradas no deben ser auditadas nuevamente
  const checkFb = (localFeedbackStore && localFeedbackStore[strId]) || null;
  const estAudCheck = (checkFb && checkFb.estado) || item.estado_fb || "";
  const estPhcCheck = (checkFb && checkFb.estado_phc) || item.estado_phc || "";
  if (isResolvedAuditState(estAudCheck, estPhcCheck)) {
    alert("Esta historia clínica ya fue cerrada y finalizada en PHC (" + (estAudCheck || "Cerrada") + "). No admite nuevas auditorías.");
    return;
  }

  isBulkAuditMode = false;
  selectedCita = item;

  const modalTitle = document.getElementById("modalFeedbackTitle");
  if (modalTitle) modalTitle.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Gestión y Retroalimentación de Historia Clínica';

  document.getElementById("modalPacienteInfo").innerText = `${item.paciente} (${item.doc}: ${item.identificacion})`;
  document.getElementById("modalCitaDetalle").innerText = `Fecha: ${item.fecha} ${item.hora} | Sede: ${item.sede} | Prof: ${item.profesional}`;

  // Información enriquecida de PHC (Orden, Acción, Observación)
  const phcBox = document.getElementById("modalPHCBox");
  const phcElem = document.getElementById("modalPHCInfo");
  if (phcBox && phcElem) {
    const phcParts = [];
    if (item.orden_phc) phcParts.push(`Orden: <strong>${escapeHtml(item.orden_phc)}</strong>`);
    if (item.prestacion_phc) phcParts.push(`Prestación: <em>${escapeHtml(item.prestacion_phc)}</em>`);
    if (item.accion_phc) phcParts.push(`Acción: ${escapeHtml(item.accion_phc)}`);
    if (item.obs_phc) phcParts.push(`Obs PHC: ${escapeHtml(item.obs_phc)}`);
    if (phcParts.length > 0) {
      phcElem.innerHTML = phcParts.join(" &nbsp;|&nbsp; ");
      phcBox.style.display = "block";
    } else {
      phcBox.style.display = "none";
    }
  }

  // Manejo de divergencia asistencial de servicio (Opción 3)
  const discrepanciaBox = document.getElementById("modalDiscrepanciaBox");
  const cupAgendaElem = document.getElementById("modalCUPAgenda");
  const cupPHCElem = document.getElementById("modalCUPPHC");
  if (discrepanciaBox) {
    if (item.cambio_servicio && item.cup_phc) {
      if (cupAgendaElem) cupAgendaElem.innerText = item.servicio || item.programa || "-";
      if (cupPHCElem) cupPHCElem.innerText = item.cup_phc;
      discrepanciaBox.style.display = "flex";
    } else {
      discrepanciaBox.style.display = "none";
    }
  }

  // Manejo de Historial y Re-auditorías de Historia Clínica
  const histContainer = document.getElementById("modalAuditHistoryContainer");
  const histBadge = document.getElementById("modalAuditHistoryBadge");
  const histList = document.getElementById("modalAuditHistoryList");

  const localRec = getFeedbackForAppointment(item, localFeedbackStore) || localFeedbackStore[String(idCita)] || {};

  // Snapshot para Control de Concurrencia (Optimistic Locking)
  window._modalOpenSnapshot = {
    id_cita: String(idCita),
    auditor: (localRec && localRec.auditor) || item.auditor_fb || "",
    fecha_gestion: (localRec && localRec.fecha_gestion) || item.fecha_fb || "",
    estado_phc: (localRec && localRec.estado_phc) || item.estado_phc || "",
    timestamp: Date.now()
  };

  // Recopilar exhaustivamente todas las auditorías previas de la cita
  const allAudits = [];
  const seenAuditKeys = new Set();
  const pushAudit = (h) => {
    if (!h) return;
    const auditor = String(h.auditor || h.auditor_fb || "").trim();
    const fecha = String(h.fecha_gestion || h.fecha_fb || h.fecha || "").trim();
    const estPHC = String(h.estado_phc || h.estado || "").trim();
    const nota = String(h.nota_aclaratoria || h.estado || "").trim();
    const obs = String(h.observacion || h.observacion_fb || "").trim();
    if (!auditor && !estPHC && (!nota || nota === "Sin Auditar" || nota === "Sin Gestión")) return;
    const key = `${auditor.toLowerCase()}|${fecha}|${estPHC.toLowerCase()}|${nota.toLowerCase()}`;
    if (!seenAuditKeys.has(key)) {
      seenAuditKeys.add(key);
      allAudits.push({ auditor, fecha_gestion: fecha, estado_phc: estPHC, nota_aclaratoria: nota, observacion: obs });
    }
  };

  if (Array.isArray(item.historial)) item.historial.forEach(pushAudit);
  if (Array.isArray(localRec.historial)) localRec.historial.forEach(pushAudit);

  // Incluir auditoría activa si existe y no está ya en el historial
  if (localRec && (localRec.auditor || localRec.estado_phc || (localRec.estado && localRec.estado !== "Sin Auditar" && localRec.estado !== "Sin Gestión"))) {
    pushAudit(localRec);
  } else if (item && item.auditor_fb && item.estado_fb && item.estado_fb !== "Sin Auditar" && item.estado_fb !== "Sin Gestión") {
    pushAudit({
      auditor: item.auditor_fb,
      fecha_gestion: item.fecha_fb || item.fecha_gestion || "-",
      estado_phc: item.estado_phc || "-",
      nota_aclaratoria: item.nota_aclaratoria || item.estado_fb,
      observacion: item.observacion_fb
    });
  }

  const isReaudit = allAudits.length > 0;

  // Notificación visual contextual de Re-auditoría
  const reauditBanner = document.getElementById("modalReauditNotice");
  if (reauditBanner) {
    if (isReaudit) {
      reauditBanner.style.display = "block";
      const descEl = document.getElementById("modalReauditDescText");
      if (descEl) {
        descEl.innerHTML = `Esta cita ya cuenta con <strong>${allAudits.length} auditoría${allAudits.length > 1 ? 's' : ''}</strong> previa${allAudits.length > 1 ? 's' : ''}. Al guardar, se registrará su nueva gestión en el historial cronológico sin sobrescribir las anteriores.`;
      }
    } else {
      reauditBanner.style.display = "none";
    }
  }

  if (modalTitle) {
    modalTitle.innerHTML = isReaudit
      ? '<i class="fa-solid fa-clipboard-check"></i> Re-auditoría / Actualizar Gestión de Historia Clínica'
      : '<i class="fa-solid fa-pen-to-square"></i> Gestión y Auditoría de Historia Clínica';
  }

  if (histContainer && histList) {
    if (isReaudit) {
      histContainer.style.display = "block";
      if (histBadge) {
        histBadge.innerText = `${allAudits.length} auditoría${allAudits.length > 1 ? 's' : ''} registrada${allAudits.length > 1 ? 's' : ''}`;
      }
      histList.innerHTML = allAudits.map((h, idx) => {
        const isLatest = (idx === allAudits.length - 1);
        return `
          <div class="audit-history-item" style="${isLatest ? 'border-left: 3px solid #0284c7; background: #f0f9ff;' : ''}">
            <div class="audit-history-item-header">
              <span class="audit-history-auditor">
                <i class="fa-solid fa-user-check"></i> <strong>${escapeHtml(h.auditor || "Auditor")}</strong>
                ${isLatest ? ' <span style="font-size:10px; background:#0284c7; color:#fff; padding:1px 6px; border-radius:10px; margin-left:6px; font-weight:600;">Última gestión</span>' : ''}
              </span>
              <span class="audit-history-date"><i class="fa-regular fa-clock"></i> ${escapeHtml(h.fecha_gestion || "-")}</span>
            </div>
            <div class="audit-history-detail">
              <strong>Estado PHC:</strong> <span style="color:#0f172a; font-weight:600;">${escapeHtml(h.estado_phc || "-")}</span>
              ${h.nota_aclaratoria ? ` | <em>${escapeHtml(h.nota_aclaratoria)}</em>` : ''}
              ${h.observacion ? `<br><span style="color:#475569; font-size:12px; margin-top:3px; display:inline-block;"><i class="fa-regular fa-comment-dots"></i> <strong>Obs:</strong> ${escapeHtml(h.observacion)}</span>` : ''}
            </div>
          </div>
        `;
      }).join("");
    } else {
      histContainer.style.display = "none";
      histList.innerHTML = "";
    }
  }

  enforceOfficialPHCSelectOptions();
  const selectPHC = document.getElementById("modalEstadoPHC");
  if (selectPHC) {
    selectPHC.value = "";
    if (isReaudit) {
      const prevAuditPHC = (localRec && localRec.estado_phc) || (item.auditor_fb && item.estado_phc);
      if (prevAuditPHC && prevAuditPHC.toLowerCase() !== "confirmada") {
        for (let opt of selectPHC.options) {
          if (opt.value && opt.value.toLowerCase() === prevAuditPHC.toLowerCase()) {
            selectPHC.value = opt.value;
            break;
          }
        }
      }
    }
  }

  const savedNota = isReaudit ? ((localRec && localRec.nota_aclaratoria) || item.nota_aclaratoria || item.estado_fb || "") : "";
  onModalEstadoPHCChange(savedNota);

  // En re-auditorías, dejar campo de nueva observación limpio con placeholder específico
  const obsInput = document.getElementById("modalObservacion");
  if (obsInput) {
    obsInput.value = "";
    obsInput.placeholder = isReaudit
      ? "Ingrese nueva observación para esta auditoría (opcional)..."
      : "Ingrese observaciones adicionales (opcional)...";
  }

  const savedAuditor = localStorage.getItem("agendaweb_last_auditor_name") || "";
  const savedCedula = localStorage.getItem("agendaweb_last_auditor_cedula") || "";

  document.getElementById("modalAuditorInput").value = savedAuditor;
  document.getElementById("modalAuditorCedula").value = savedCedula;

  const submitBtn = document.getElementById("btnSubmitFeedback");
  if (submitBtn) {
    submitBtn.innerHTML = isReaudit
      ? '<i class="fa-solid fa-cloud-arrow-up"></i> Guardar Re-auditoría y Sincronizar'
      : '<i class="fa-solid fa-cloud-arrow-up"></i> Guardar y Sincronizar';
  }

  requestAnimationFrame(() => {
    const m = document.getElementById("feedbackModal");
    if (m) m.classList.add("open");
  });
}

function openBulkFeedbackModal() {
  if (selectedCitasSet.size === 0) {
    alert("Por favor seleccione al menos una historia clínica para auditar.");
    return;
  }

  isBulkAuditMode = true;
  selectedCita = null;

  const count = selectedCitasSet.size;
  const modalTitle = document.getElementById("modalFeedbackTitle");
  if (modalTitle) modalTitle.innerHTML = `<i class="fa-solid fa-list-check"></i> Auditoría Masiva de Historias Clínicas (${count} seleccionadas)`;

  document.getElementById("modalPacienteInfo").innerHTML = `<span style="color: #0284c7; font-size: 13px; font-weight: 700;">${count} historias clínicas seleccionadas para auditoría en lote</span>`;
  document.getElementById("modalCitaDetalle").innerText = `Se aplicará el mismo estado PHC, nota aclaratoria y observación a todas las ${count} historias clínicas seleccionadas.`;

  const discrepanciaBox = document.getElementById("modalDiscrepanciaBox");
  if (discrepanciaBox) discrepanciaBox.style.display = "none";
  const histContainer = document.getElementById("modalAuditHistoryContainer");
  if (histContainer) histContainer.style.display = "none";

  enforceOfficialPHCSelectOptions();
  const selectPHC = document.getElementById("modalEstadoPHC");
  if (selectPHC) selectPHC.value = "";

  onModalEstadoPHCChange("");

  document.getElementById("modalObservacion").value = "";

  const savedAuditor = localStorage.getItem("agendaweb_last_auditor_name") || "";
  const savedCedula = localStorage.getItem("agendaweb_last_auditor_cedula") || "";

  document.getElementById("modalAuditorInput").value = savedAuditor;
  document.getElementById("modalAuditorCedula").value = savedCedula;

  const submitBtn = document.getElementById("btnSubmitFeedback");
  if (submitBtn) submitBtn.innerText = `Guardar ${count} Gestiones y Sincronizar`;

  requestAnimationFrame(() => {
    const m = document.getElementById("feedbackModal");
    if (m) m.classList.add("open");
  });
}

function closeFeedbackModal() {
  document.getElementById("feedbackModal").classList.remove("open");
  const dropdown = document.getElementById("dropdownModalAuditor");
  if (dropdown) dropdown.style.display = "none";
  const discrepanciaBox = document.getElementById("modalDiscrepanciaBox");
  if (discrepanciaBox) discrepanciaBox.style.display = "none";
  const histContainer = document.getElementById("modalAuditHistoryContainer");
  if (histContainer) histContainer.style.display = "none";
  selectedCita = null;
  isBulkAuditMode = false;
}


/**
 * Resuelve de forma robusta y garantizada la Cédula/ID del Profesional
 * a partir de la cita médica, mapeo de usuarios o registros del dashboard.
 */
function getDoctorIdFromAppointment(appt) {
  if (!appt) return "";
  // 1. Cédula directa en el objeto cita
  let docId = appt.cedula_profesional || appt.id_profesional || appt.cedula_medico;
  if (docId && String(docId).trim() && String(docId).trim() !== "0" && String(docId).trim() !== "undefined") {
    return String(docId).trim();
  }

  // 2. Búsqueda por nombre del profesional en mapa de usuarios en memoria
  const profName = (appt.profesional || appt.nombre_profesional || "").trim();
  if (profName) {
    if (typeof userCedulaMap === "object" && userCedulaMap) {
      if (userCedulaMap[profName]) return String(userCedulaMap[profName]).trim();
      if (typeof toNomPropio === "function" && userCedulaMap[toNomPropio(profName)]) {
        return String(userCedulaMap[toNomPropio(profName)]).trim();
      }
      const cleanProf = profName.toLowerCase();
      const foundKey = Object.keys(userCedulaMap).find(k => k.toLowerCase().trim() === cleanProf);
      if (foundKey && userCedulaMap[foundKey]) {
        return String(userCedulaMap[foundKey]).trim();
      }
    }

    // 3. Fallback en rawDashboardData.filter_options.user_cedula_map
    if (typeof rawDashboardData !== "undefined" && rawDashboardData && rawDashboardData.filter_options && rawDashboardData.filter_options.user_cedula_map) {
      const rawMap = rawDashboardData.filter_options.user_cedula_map;
      if (rawMap[profName]) return String(rawMap[profName]).trim();
      const cleanProf = profName.toLowerCase();
      const foundKey = Object.keys(rawMap).find(k => k.toLowerCase().trim() === cleanProf);
      if (foundKey && rawMap[foundKey]) {
        return String(rawMap[foundKey]).trim();
      }
    }

    // 4. Fallback en medicos_pending y demora_medicos_raw
    if (typeof rawDashboardData !== "undefined" && rawDashboardData) {
      const cleanProf = profName.toLowerCase();
      if (Array.isArray(rawDashboardData.medicos_pending)) {
        const m = rawDashboardData.medicos_pending.find(x => (x.profesional || "").toLowerCase().trim() === cleanProf);
        if (m && m.identificacion) return String(m.identificacion).trim();
      }
      if (Array.isArray(rawDashboardData.demora_medicos_raw)) {
        const d = rawDashboardData.demora_medicos_raw.find(x => (x.profesional || "").toLowerCase().trim() === cleanProf);
        if (d && d.id_medico) return String(d.id_medico).trim();
      }
    }
  }

  // 5. Fallback por si la propiedad genérica cedula no corresponde al paciente
  if (appt.cedula && String(appt.cedula).trim() !== String(appt.identificacion).trim()) {
    return String(appt.cedula).trim();
  }

  return "";
}

async function saveFeedback() {

  if (!isBulkAuditMode && !selectedCita) return;
  if (isBulkAuditMode && selectedCitasSet.size === 0) return;

  const saveBtn = document.getElementById("btnSubmitFeedback") || document.querySelector("#feedbackForm button[type='submit']");
  const origHtml = saveBtn ? saveBtn.innerHTML : 'Guardar y Sincronizar';

  const estado_phc = (document.getElementById("modalEstadoPHC") ? document.getElementById("modalEstadoPHC").value : "").trim();
  const selectNota = document.getElementById("modalNotaAclaratoria") || document.getElementById("modalEstado");
  const nota_aclaratoria = (selectNota ? selectNota.value : "").trim();
  const estado = nota_aclaratoria || estado_phc;
  const observacion = (document.getElementById("modalObservacion").value || "").trim();
  const auditor = (document.getElementById("modalAuditorInput").value || "").trim();
  const cedula_last4 = (document.getElementById("modalAuditorCedula").value || "").trim();

  if (!estado_phc) {
    alert("Por favor seleccione el Estado actual de la historia clínica en PHC (Obligatorio).");
    if (document.getElementById("modalEstadoPHC")) document.getElementById("modalEstadoPHC").focus();
    return;
  }

  if (!ESTADOS_PHC_OFICIALES.includes(estado_phc)) {
    alert(`⚠️ Versión desactualizada detectada.\n\nEl estado '${estado_phc}' ya no es válido en el sistema.\nLa página se recargará ahora para cargar la última versión oficial.`);
    window.location.reload(true);
    return;
  }

  if (!nota_aclaratoria) {
    alert("Por favor seleccione la Nota aclaratoria (Obligatorio).");
    if (selectNota) selectNota.focus();
    return;
  }

  const validNotas = NOTAS_POR_ESTADO_PHC[estado_phc] || [];
  if (!validNotas.includes(nota_aclaratoria)) {
    alert(`La nota aclaratoria seleccionada no corresponde al estado '${estado_phc}'. Por favor verifique.`);
    if (selectNota) selectNota.focus();
    return;
  }

  if (!auditor) {
    alert("Por favor ingrese o seleccione su Nombre de Auditor / Usuario (Obligatorio).");
    return;
  }

  if (!cedula_last4 || cedula_last4.length !== 4 || !/^\d{4}$/.test(cedula_last4)) {
    alert("Por favor ingrese únicamente los 4 últimos dígitos numéricos de su Cédula (Obligatorio como validador).");
    return;
  }

  // Validar coincidencia estricta con la cédula del usuario en la base de datos
  let realCedula = userCedulaMap[auditor];
  if (!realCedula && userCedulaMap) {
    const key = Object.keys(userCedulaMap).find(k => k.toLowerCase().trim() === auditor.toLowerCase().trim());
    if (key) realCedula = userCedulaMap[key];
  }

  if (realCedula) {
    const realStr = String(realCedula).trim();
    if (!realStr.endsWith(cedula_last4)) {
      alert(`❌ Validación de Seguridad Fallida:\n\nLos 4 últimos dígitos ingresados (${cedula_last4}) NO coinciden con la cédula registrada para el usuario [${auditor}].\n\nPor favor verifique e intente nuevamente.`);
      return;
    }
  }

  const cedula_auditor = cedula_last4;

  try {
    localStorage.setItem("agendaweb_last_auditor_name", auditor);
    localStorage.setItem("agendaweb_last_auditor_cedula", cedula_last4);
  } catch (ex) { }

  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Guardando...';
  }

  try {
    if (isBulkAuditMode) {
      const ids_citas = Array.from(selectedCitasSet);
      const todayStr = new Date().toLocaleDateString('es-CO');

      // 1. Aplicación local inmediata en memoria (Optimistic UI ultra-veloz: 0 ms de retraso)
      ids_citas.forEach(id => {
        const itmMatch = (currentDetalleData && currentDetalleData.find(d => String(d.id_cita) === String(id))) ||
          (rawDashboardData && rawDashboardData.detalle_pendientes && rawDashboardData.detalle_pendientes.find(d => String(d.id_cita) === String(id))) || {};
        const bIdProf = getDoctorIdFromAppointment(itmMatch);
        const bNomProf = itmMatch.profesional || itmMatch.nombre_profesional || "";
        const bSede = itmMatch.nombre_ips || itmMatch.sede || "";
        const bFecha = itmMatch.fecha || itmMatch.fecha_atencion || "";
        const bHora = itmMatch.hora || itmMatch.hora_atencion || "";
        const bProg = itmMatch.programa || itmMatch.servicio || "";

        saveLocalFeedback(id, {
          estado: estado,
          nota_aclaratoria: nota_aclaratoria,
          estado_phc: estado_phc,
          observacion: observacion,
          auditor: auditor,
          fecha_gestion: todayStr,
          sede: bSede,
          fecha_cita: bFecha,
          hora_cita: bHora,
          programa: bProg,
          id_profesional: bIdProf,
          nombre_profesional: bNomProf
        });

        const itm = currentDetalleData && currentDetalleData.find(d => String(d.id_cita) === String(id));
        if (itm) {
          itm.estado_phc = estado_phc;
          itm.estado_fb = estado;
          itm.nota_aclaratoria = nota_aclaratoria;
          itm.observacion_fb = observacion;
          itm.auditor_fb = auditor;
          itm.fecha_fb = todayStr;
        }
        if (rawDashboardData && rawDashboardData.detalle_pendientes) {
          const rItm = rawDashboardData.detalle_pendientes.find(d => String(d.id_cita) === String(id));
          if (rItm) {
            rItm.estado_phc = estado_phc;
            rItm.estado_fb = estado;
            rItm.nota_aclaratoria = nota_aclaratoria;
            rItm.observacion_fb = observacion;
            rItm.auditor_fb = auditor;
            rItm.fecha_fb = todayStr;
          }
        }
      });

      selectedCitasSet.clear();
      isGlobalSelectionActive = false;
      updateBulkActionButton();
      closeFeedbackModal();
      renderCurrentDataState();
      showToast(`✓ ${ids_citas.length} auditorías guardadas correctamente`);

      // 2. Sincronización remota asíncrona en segundo plano (No bloquea la pantalla ni el navegador)
      (async () => {
        try {
          if (isLocalhost) {
            await fetch("/api/feedback", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ids_citas, estado, nota_aclaratoria, estado_phc, observacion, auditor, cedula_auditor })
            });
          } else if (OFFICIAL_APPS_SCRIPT_URL) {
            const batchRecords = ids_citas.map(id => {
              const item = (currentDetalleData && currentDetalleData.find(d => String(d.id_cita) === String(id))) ||
                (rawDashboardData && rawDashboardData.detalle_pendientes && rawDashboardData.detalle_pendientes.find(d => String(d.id_cita) === String(id))) || {};
              return {
                id_cita: id, estado, nota_aclaratoria, estado_phc, observacion, auditor, cedula_auditor,
                fecha_gestion: new Date().toLocaleString('es-CO'),
                ip_equipo: "Web App (GitHub Pages)", usuario_pc: "Usuario Web", nombre_equipo: "Navegador Web",
                sede: item.nombre_ips || item.sede || "",
                fecha_cita: item.fecha || item.fecha_atencion || "",
                hora_cita: item.hora || item.hora_atencion || "",
                programa: item.programa || item.servicio || "",
                id_profesional: getDoctorIdFromAppointment(item),
                nombre_profesional: item.profesional || item.nombre_profesional || ""
              };
            });
            await fetch(OFFICIAL_APPS_SCRIPT_URL, {
              method: "POST",
              mode: "no-cors",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "save_batch_feedback", records: batchRecords })
            });
          }
        } catch (errBulkSync) {
          console.warn("Aviso: Sincronización masiva en segundo plano:", errBulkSync);
        }
      })();

    } else {
      // Modo auditoría individual
      const id_cita = selectedCita.id_cita;
      const cSede = selectedCita.nombre_ips || selectedCita.sede || "";
      const cFecha = selectedCita.fecha || selectedCita.fecha_atencion || "";
      const cHora = selectedCita.hora || selectedCita.hora_atencion || "";
      const cProg = selectedCita.programa || selectedCita.servicio || "";
      const cIdProf = getDoctorIdFromAppointment(selectedCita);
      const cNomProf = selectedCita.profesional || selectedCita.nombre_profesional || "";
      const todayStr = new Date().toLocaleDateString('es-CO');

      // Preservar historial completo (tanto de cache local como del dashboard central/Google Sheets)
      // Control de Concurrencia (Optimistic Locking): detectar colisión entre auditores
      const curLatest = getFeedbackForAppointment(selectedCita, localFeedbackStore) || localFeedbackStore[String(id_cita)] || {};
      const curAuditor = curLatest.auditor || selectedCita.auditor_fb || "";
      const curFecha = curLatest.fecha_gestion || selectedCita.fecha_fb || "";
      if (window._modalOpenSnapshot && window._modalOpenSnapshot.id_cita === String(id_cita)) {
        const changedRemotely = (window._modalOpenSnapshot.auditor && curAuditor && curAuditor !== window._modalOpenSnapshot.auditor) ||
                               (window._modalOpenSnapshot.fecha_gestion && curFecha && curFecha !== window._modalOpenSnapshot.fecha_gestion);
        if (changedRemotely) {
          const confirmOverwrite = confirm(
            `⚠️ Control de Concurrencia (Colisión de Auditoría Detectada):\n\n` +
            `Esta cita fue modificada por [${curAuditor}] el ${curFecha} mientras el formulario estuvo abierto.\n\n` +
            `¿Desea registrar de todos modos su nueva auditoría cronológica?`
          );
          if (!confirmOverwrite) {
            if (saveBtn) { saveBtn.disabled = false; saveBtn.innerHTML = origHtml; }
            return;
          }
        }
      }

      // Preservar historial completo (tanto de cache local como del dashboard central/Google Sheets)
      const existingLocal = curLatest;
      let localHist = [];
      if (Array.isArray(existingLocal.historial) && existingLocal.historial.length > 0) {
        localHist = [...existingLocal.historial];
      } else if (Array.isArray(selectedCita.historial) && selectedCita.historial.length > 0) {
        localHist = [...selectedCita.historial];
      }

      // Snapshot de la auditoría anterior previa para conservarla íntegramente
      const prevAuditor = existingLocal.auditor || selectedCita.auditor_fb || "";
      const prevEstPHC = existingLocal.estado_phc || selectedCita.estado_phc || "";
      const prevNota = existingLocal.nota_aclaratoria || existingLocal.estado || selectedCita.nota_aclaratoria || selectedCita.estado_fb || "";
      const prevObs = existingLocal.observacion || selectedCita.observacion_fb || "";
      const prevFecha = existingLocal.fecha_gestion || selectedCita.fecha_fb || selectedCita.fecha_gestion || "";

      if (prevAuditor && prevNota && prevNota !== "Sin Auditar" && prevNota !== "Sin Gestión") {
        const snap = {
          estado: prevNota,
          nota_aclaratoria: prevNota,
          estado_phc: prevEstPHC,
          observacion: prevObs,
          auditor: prevAuditor,
          fecha_gestion: prevFecha
        };
        const isDup = localHist.some(h =>
          h.fecha_gestion === snap.fecha_gestion &&
          h.estado_phc === snap.estado_phc &&
          h.auditor === snap.auditor &&
          h.nota_aclaratoria === snap.nota_aclaratoria
        );
        if (!isDup) localHist.push(snap);
      }

      const feedbackPayload = {
        estado: estado,
        nota_aclaratoria: nota_aclaratoria,
        estado_phc: estado_phc,
        observacion: observacion,
        auditor: auditor,
        fecha_gestion: todayStr,
        sede: cSede,
        fecha_cita: cFecha,
        hora_cita: cHora,
        programa: cProg,
        id_profesional: cIdProf,
        nombre_profesional: cNomProf,
        historial: localHist,
        synced: false
      };

      // 1. Guardado local inmediato en memoria (Optimistic UI ultra-veloz: 0 ms de retraso)
      saveLocalFeedback(id_cita, feedbackPayload);
      if (selectedCita && selectedCita.id_cita_legacy && String(selectedCita.id_cita_legacy) !== String(id_cita)) {
        saveLocalFeedback(selectedCita.id_cita_legacy, feedbackPayload, true);
      }

      if (selectedCita) {
        selectedCita.estado_phc = estado_phc;
        selectedCita.estado_fb = estado;
        selectedCita.nota_aclaratoria = nota_aclaratoria;
        selectedCita.observacion_fb = observacion;
        selectedCita.auditor_fb = auditor;
        selectedCita.fecha_fb = todayStr;
        selectedCita.historial = localHist;
      }
      if (rawDashboardData && rawDashboardData.detalle_pendientes) {
        const rItm = rawDashboardData.detalle_pendientes.find(d => String(d.id_cita) === String(id_cita));
        if (rItm) {
          rItm.estado_phc = estado_phc;
          rItm.estado_fb = estado;
          rItm.nota_aclaratoria = nota_aclaratoria;
          rItm.observacion_fb = observacion;
          rItm.auditor_fb = auditor;
          rItm.fecha_fb = todayStr;
          rItm.historial = localHist;
        }
      }

      selectedCitasSet.delete(String(id_cita));
      updateBulkActionButton();
      closeFeedbackModal();
      renderCurrentDataState();
      showToast("✓ Auditoría guardada exitosamente");

      // 2. Sincronización remota asíncrona en segundo plano (No congela el navegador)
      (async () => {
        try {
          if (isLocalhost) {
            await fetch("/api/feedback", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                id_cita, estado, nota_aclaratoria, estado_phc, observacion, auditor, cedula_auditor,
                sede: cSede, fecha_cita: cFecha, hora_cita: cHora, programa: cProg, id_profesional: cIdProf, nombre_profesional: cNomProf
              })
            });
          } else if (OFFICIAL_APPS_SCRIPT_URL) {
            const payload = {
              id_cita: id_cita,
              estado: estado,
              nota_aclaratoria: nota_aclaratoria,
              estado_phc: estado_phc,
              observacion: observacion,
              auditor: auditor,
              cedula_auditor: cedula_auditor,
              fecha_gestion: new Date().toLocaleString('es-CO'),
              ip_equipo: "Web App (GitHub Pages)",
              usuario_pc: "Usuario Web",
              nombre_equipo: "Navegador Web",
              sede: cSede,
              fecha_cita: cFecha,
              hora_cita: cHora,
              programa: cProg,
              id_profesional: cIdProf,
              nombre_profesional: cNomProf,
              historial: localHist
            };
            await fetch(OFFICIAL_APPS_SCRIPT_URL, {
              method: "POST",
              mode: "no-cors",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload)
            });
          }
        } catch (errSync) {
          console.warn("Aviso: Sincronización en segundo plano falló. Encolando para reintento offline:", errSync);
          await AgendaDB.addOfflineAudit({
            id_cita,
            payload: isLocalhost ? {
              id_cita, estado, nota_aclaratoria, estado_phc, observacion, auditor, cedula_auditor,
              sede: cSede, fecha_cita: cFecha, hora_cita: cHora, programa: cProg, id_profesional: cIdProf, nombre_profesional: cNomProf
            } : {
              id_cita: id_cita, estado: estado, nota_aclaratoria: nota_aclaratoria, estado_phc: estado_phc,
              observacion: observacion, auditor: auditor, cedula_auditor: cedula_auditor,
              fecha_gestion: new Date().toLocaleString('es-CO'),
              ip_equipo: "Web App (GitHub Pages)", usuario_pc: "Usuario Web", nombre_equipo: "Navegador Web",
              sede: cSede, fecha_cita: cFecha, hora_cita: cHora, programa: cProg,
              id_profesional: cIdProf, nombre_profesional: cNomProf, historial: localHist
            }
          });
          processOfflineAuditsQueue();
        }
      })();
    }
  } catch (err) {
    console.error("Error al guardar gestión:", err);
    alert("Error al procesar la auditoría localmente.");
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.innerHTML = origHtml;
    }
  }
}

async function downloadExcel() {
  // 1. Intentar descargar desde el backend local si está ejecutándose
  try {
    const res = await fetch("/api/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filters: currentFilters })
    });

    if (res.ok) {
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Citas_Pendientes_AGENDAWEB_${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
  } catch (err) {
    console.log("Backend dinámico no disponible, generando Excel directamente en el navegador (Web)...");
  }

  // 2. Fallback del lado del cliente usando SheetJS o Blob
  try {
    const data = rawDashboardData ? applyClientFiltersToData(rawDashboardData, currentFilters) : null;
    const detalles = (data && data.detalle_pendientes) ? data.detalle_pendientes : [];

    if (!detalles || detalles.length === 0) {
      alert("No hay citas pendientes disponibles para exportar con los filtros seleccionados.");
      return;
    }

    const headersDetalle = [
      "Fecha", "Hora", "Sede", "Tipo Doc", "Identificación",
      "Paciente", "Programa", "Profesional", "Estado PHC", "Nota Aclaratoria",
      "Observación Auditor", "Auditor"
    ];

    const rowsDetalle = detalles.map(item => {
      return {
        "Fecha": item.fecha || "",
        "Hora": item.hora || "",
        "Sede": item.sede || "",
        "Tipo Doc": item.doc || item.tipo_doc || "CC",
        "Identificación": item.identificacion || "",
        "Paciente": item.paciente || "",
        "Programa": item.programa || "",
        "Profesional": item.profesional || "",
        "Estado PHC": item.estado_phc || "Confirmada",
        "Nota Aclaratoria": item.estado_fb || item.nota_aclaratoria || item.estado || "",
        "Observación Auditor": item.observacion_fb || item.observacion || "",
        "Auditor": item.auditor_fb || item.auditor || ""
      };
    });

    if (typeof XLSX !== "undefined") {
      const wb = XLSX.utils.book_new();

      // Hoja 1: Resumen Sedes
      const sedesSummary = (data && data.sedes_summary) ? data.sedes_summary : [];
      const headersSedes = ["Sede / CIS", "Total Pendientes", "En Progreso", "Sin Auditar", "% Cobertura Gestión"];
      const rowsSedes = sedesSummary.map(s => ({
        "Sede / CIS": s["NOMBRE IPS"] || "",
        "Total Pendientes": s.pendientes || 0,
        "En Progreso": s.en_progreso || 0,
        "Sin Auditar": s.sin_auditar !== undefined ? s.sin_auditar : Math.max(0, (s.pendientes || 0) - (s.gestionadas || 0)),
        "% Cobertura Gestión": `${s.pct_gestion || 0}%`
      }));
      const wsSedes = XLSX.utils.json_to_sheet(rowsSedes, { header: headersSedes });
      wsSedes['!cols'] = headersSedes.map(h => ({
        wch: Math.max(h.length + 3, ...rowsSedes.map(r => String(r[h] || '').length + 2))
      }));
      XLSX.utils.book_append_sheet(wb, wsSedes, "Resumen Sedes");

      // Hoja 2: Citas por Profesional
      const medicosPending = (data && data.medicos_pending) ? data.medicos_pending : [];
      const headersMedicos = ["Profesional", "Identificación", "Sede Asignada", "Especialidad Principal", "Pendientes"];
      const rowsMedicos = medicosPending.map(m => ({
        "Profesional": m["NOMBRE PROFESIONAL"] || "",
        "Identificación": m.identificacion || "",
        "Sede Asignada": m["NOMBRE IPS"] || "",
        "Especialidad Principal": m.specialty || getDoctorSpecialty(m["NOMBRE PROFESIONAL"]),
        "Pendientes": m.pendientes || 0
      }));
      const wsMedicos = XLSX.utils.json_to_sheet(rowsMedicos, { header: headersMedicos });
      wsMedicos['!cols'] = headersMedicos.map(h => ({
        wch: Math.max(h.length + 3, ...rowsMedicos.map(r => String(r[h] || '').length + 2))
      }));
      XLSX.utils.book_append_sheet(wb, wsMedicos, "Por Profesional");

      // Hoja 3: Detalle Citas
      const wsDetalle = XLSX.utils.json_to_sheet(rowsDetalle, { header: headersDetalle });
      wsDetalle['!cols'] = headersDetalle.map(h => ({
        wch: Math.max(h.length + 3, ...rowsDetalle.map(r => String(r[h] || '').length + 2))
      }));
      XLSX.utils.book_append_sheet(wb, wsDetalle, "Detalle Citas");

      XLSX.writeFile(wb, `Citas_Pendientes_AGENDAWEB_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } else {
      // Respaldo secundario a archivo CSV compatible con Excel (BOM UTF-8)
      let csvContent = "\uFEFF" + headersDetalle.join(";") + "\n";
      rowsDetalle.forEach(r => {
        const line = headersDetalle.map(h => `"${String(r[h] || "").replace(/"/g, '""')}"`).join(";");
        csvContent += line + "\n";
      });

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Citas_Pendientes_AGENDAWEB_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  } catch (err) {
    console.error("Error al exportar Excel en el navegador:", err);
    alert("Error al descargar el archivo Excel.");
  }
}

// =========================================================================
// GESTOR INTEGRAL DEL PANEL DE CONFIGURACIÓN DEL SISTEMA (LOCAL)
// =========================================================================

let loadedSystemConfig = null;
let currentCleaningRules = [];
currentCisMappings = currentCisMappings || {};

function openConfigModal() {
  const modal = document.getElementById("configModal");
  if (modal) {
    modal.classList.add("open");
    loadConfigData();
  }
}

function closeConfigModal() {
  const modal = document.getElementById("configModal");
  if (modal) modal.classList.remove("open");
}

function switchConfigTab(tabKey) {
  const tabs = ['db', 'clean', 'cis', 'github'];
  tabs.forEach(k => {
    const btn = document.getElementById(`tabBtn-${k}`);
    const pane = document.getElementById(`tabPane-${k}`);
    if (btn) btn.classList.toggle('active', k === tabKey);
    if (pane) pane.classList.toggle('active', k === tabKey);
  });
}

function togglePasswordVisibility(inputId, btn) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const isPwd = input.type === 'password';
  input.type = isPwd ? 'text' : 'password';
  const icon = btn.querySelector('i');
  if (icon) {
    icon.className = isPwd ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye';
  }
}

async function loadConfigData() {
  try {
    const res = await fetch("/api/config");
    if (!res.ok) throw new Error("Error HTTP " + res.status);
    const data = await res.json();
    loadedSystemConfig = data;

    const dbCfg = data.db_config || {};
    const dbParams = dbCfg.database || {};
    const ghParams = dbCfg.github || {};
    const dbs = dbParams.databases || {};
    const publicCfg = data.config || {};

    // Pestaña 1: Base de Datos
    const hostEl = document.getElementById("cfgDbHost");
    if (hostEl) hostEl.value = dbParams.server || "172.200.6.135";
    const portEl = document.getElementById("cfgDbPort");
    if (portEl) portEl.value = dbParams.port || "1433";
    const userEl = document.getElementById("cfgDbUser");
    if (userEl) userEl.value = dbParams.username || "gesis";
    const pwdEl = document.getElementById("cfgDbPassword");
    if (pwdEl) pwdEl.value = dbParams.password || "";
    const agEl = document.getElementById("cfgDbAgenda");
    if (agEl) agEl.value = dbs.agendaweb || "BDAGENDAWEB";
    const svEl = document.getElementById("cfgDbSvces");
    if (svEl) svEl.value = dbs.svces || "BDSVCES";
    const sapEl = document.getElementById("cfgDbSap");
    if (sapEl) sapEl.value = dbs.sap || "BDSAP";

    const dbStatus = document.getElementById("cfgDbStatus");
    if (dbStatus) {
      dbStatus.className = "config-status-tag";
      dbStatus.style.display = "none";
      dbStatus.innerHTML = "";
    }

    // Pestaña 2: Reglas de Limpieza
    currentCleaningRules = Array.isArray(publicCfg.text_cleaning_rules) ? JSON.parse(JSON.stringify(publicCfg.text_cleaning_rules)) : [];
    renderCleaningRulesTable();

    // Pestaña 3: Mapeo de CIS
    currentCisMappings = (publicCfg.cis_mappings && typeof publicCfg.cis_mappings === 'object') ? JSON.parse(JSON.stringify(publicCfg.cis_mappings)) : {};
    renderCisCards();

    // Pestaña 4: GitHub
    const ghRepoEl = document.getElementById("cfgGhRepo");
    if (ghRepoEl) ghRepoEl.value = ghParams.repo || "unionsaludvida2/cierredehistorias";
    const ghBranchEl = document.getElementById("cfgGhBranch");
    if (ghBranchEl) ghBranchEl.value = ghParams.branch || "main";
    const ghTokenEl = document.getElementById("cfgGhToken");
    if (ghTokenEl) ghTokenEl.value = ghParams.token || "";

    const ghStatus = document.getElementById("cfgGhStatus");
    if (ghStatus) {
      ghStatus.className = "config-status-tag";
      ghStatus.style.display = "none";
      ghStatus.innerHTML = "";
    }
  } catch (err) {
    console.error("Error al cargar configuración:", err);
    showToast("Error al cargar la configuración desde el servidor local.");
  }
}

// --- PESTAÑA 2: CONTROLADOR DE REGLAS DE LIMPIEZA DE TEXTO ---
function renderCleaningRulesTable(filterQuery = "") {
  const tbody = document.getElementById("tbodyCleaningRules");
  const countBadge = document.getElementById("cleaningRulesCount");
  if (!tbody) return;

  tbody.innerHTML = "";
  const q = (filterQuery || "").trim().toLowerCase();

  let visibleCount = 0;
  currentCleaningRules.forEach((rule, index) => {
    const target = Array.isArray(rule) ? (rule[0] || "") : "";
    const replacement = Array.isArray(rule) ? (rule[1] || "") : "";

    if (q && !target.toLowerCase().includes(q) && !replacement.toLowerCase().includes(q)) {
      return;
    }
    visibleCount++;

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><code>${escapeHtml(target)}</code></td>
      <td>${replacement ? `<code>${escapeHtml(replacement)}</code>` : '<em style="color:#94a3b8;">(Eliminar / Vacío)</em>'}</td>
      <td style="text-align: center;">
        <button type="button" class="btn-icon-del" onclick="removeCleaningRule(${index})" title="Eliminar regla">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  if (countBadge) {
    countBadge.innerText = `${visibleCount} de ${currentCleaningRules.length} reglas`;
  }

  if (visibleCount === 0) {
    tbody.innerHTML = `<tr><td colspan="3" style="text-align:center; color:#94a3b8; padding:18px;">No se encontraron reglas que coincidan.</td></tr>`;
  }
}

function filterCleaningRulesTable() {
  const input = document.getElementById("searchCleaningRules");
  renderCleaningRulesTable(input ? input.value : "");
}

function addTextCleaningRule() {
  const targetEl = document.getElementById("newRuleTarget");
  const replEl = document.getElementById("newRuleReplacement");
  if (!targetEl) return;

  const target = targetEl.value.trim();
  const replacement = replEl ? replEl.value.trim() : "";

  if (!target) {
    alert("Por favor ingrese el texto o patrón a buscar.");
    targetEl.focus();
    return;
  }

  // Verificar si ya existe exactamente la misma regla
  const exists = currentCleaningRules.some(r => Array.isArray(r) && r[0] === target);
  if (exists) {
    if (!confirm(`La regla para "${target}" ya existe. ¿Desea actualizar su reemplazo?`)) {
      return;
    }
    currentCleaningRules = currentCleaningRules.filter(r => !(Array.isArray(r) && r[0] === target));
  }

  currentCleaningRules.push([target, replacement]);
  targetEl.value = "";
  if (replEl) replEl.value = "";

  renderCleaningRulesTable(document.getElementById("searchCleaningRules") ? document.getElementById("searchCleaningRules").value : "");
  showToast(`Regla "${target}" agregada correctamente.`);
}

function removeCleaningRule(index) {
  if (index >= 0 && index < currentCleaningRules.length) {
    const removed = currentCleaningRules.splice(index, 1);
    renderCleaningRulesTable(document.getElementById("searchCleaningRules") ? document.getElementById("searchCleaningRules").value : "");
    showToast(`Regla "${removed[0] ? removed[0][0] : ''}" eliminada.`);
  }
}

// --- PESTAÑA 3: CONTROLADOR DE MAPEO DE SEDES (CIS) ---
function renderCisCards(filterQuery = "") {
  const container = document.getElementById("cisCardsContainer");
  const countBadge = document.getElementById("cisMappingsCount");
  if (!container) return;

  container.innerHTML = "";
  const q = (filterQuery || "").trim().toLowerCase();

  const keys = Object.keys(currentCisMappings);
  let visibleCount = 0;

  keys.forEach(canonical => {
    const aliases = Array.isArray(currentCisMappings[canonical]) ? currentCisMappings[canonical] : [];

    // Filtro predictivo
    if (q) {
      const matchCanonical = canonical.toLowerCase().includes(q);
      const matchAlias = aliases.some(a => (a || "").toLowerCase().includes(q));
      if (!matchCanonical && !matchAlias) return;
    }
    visibleCount++;

    const card = document.createElement("div");
    card.className = "cis-card";

    // Encabezado
    const header = document.createElement("div");
    header.className = "cis-card-header";
    header.innerHTML = `
      <span class="cis-canonical-name">
        <i class="fa-solid fa-hospital"></i> ${escapeHtml(canonical)}
        <small style="color:#64748b; font-weight:normal;">(${aliases.length} variante${aliases.length === 1 ? '' : 's'})</small>
      </span>
      <button type="button" class="btn-icon-del" onclick="deleteCisCanonical('${escapeJsString(canonical)}')" title="Eliminar sede canónica y sus variantes">
        <i class="fa-solid fa-trash-can"></i>
      </button>
    `;
    card.appendChild(header);

    // Contenedor de chips de variantes
    const chipsBox = document.createElement("div");
    chipsBox.className = "cis-chips-container";

    aliases.forEach(alias => {
      const chip = document.createElement("span");
      chip.className = "cis-chip";
      chip.innerHTML = `
        ${escapeHtml(alias)}
        <span class="chip-remove" onclick="removeCisAlias('${escapeJsString(canonical)}', '${escapeJsString(alias)}')" title="Eliminar variante">&times;</span>
      `;
      chipsBox.appendChild(chip);
    });

    // Input inline para agregar variante rápida
    const inputInline = document.createElement("input");
    inputInline.type = "text";
    inputInline.className = "cis-add-alias-input";
    inputInline.placeholder = "+ Variante [Enter]";
    inputInline.title = "Escriba una variante y presione Enter para agregarla";
    inputInline.onkeydown = function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        addCisAliasFromInput(canonical, this);
      }
    };
    chipsBox.appendChild(inputInline);

    card.appendChild(chipsBox);
    container.appendChild(card);
  });

  if (countBadge) {
    countBadge.innerText = `${visibleCount} de ${keys.length} sedes`;
  }

  if (visibleCount === 0) {
    container.innerHTML = `<div style="text-align:center; color:#94a3b8; padding:24px; background:#fff; border-radius:8px; border:1px dashed #cbd5e1;">No se encontraron sedes configuradas. Puede crear una nueva arriba.</div>`;
  }
}

function filterCisCards() {
  const input = document.getElementById("searchCisMappings");
  renderCisCards(input ? input.value : "");
}

function addNewCisCanonical() {
  const canEl = document.getElementById("newCisCanonical");
  const aliEl = document.getElementById("newCisInitialAliases");
  if (!canEl) return;

  const canonical = canEl.value.trim();
  if (!canonical) {
    alert("Por favor ingrese el nombre canónico oficial de la sede.");
    canEl.focus();
    return;
  }

  let aliases = [];
  if (aliEl && aliEl.value.trim()) {
    aliases = aliEl.value.split(",").map(s => s.trim()).filter(Boolean);
  }

  // Si ya existe la sede, combinar
  if (currentCisMappings[canonical]) {
    aliases.forEach(a => {
      if (!currentCisMappings[canonical].includes(a)) {
        currentCisMappings[canonical].push(a);
      }
    });
  } else {
    currentCisMappings[canonical] = aliases;
  }

  canEl.value = "";
  if (aliEl) aliEl.value = "";

  renderCisCards(document.getElementById("searchCisMappings") ? document.getElementById("searchCisMappings").value : "");
  showToast(`Sede "${canonical}" configurada con éxito.`);
}

function deleteCisCanonical(canonical) {
  if (confirm(`¿Está seguro de eliminar la sede canónica "${canonical}" y todas sus variantes asociadas?`)) {
    delete currentCisMappings[canonical];
    renderCisCards(document.getElementById("searchCisMappings") ? document.getElementById("searchCisMappings").value : "");
    showToast(`Sede "${canonical}" eliminada.`);
  }
}

function addCisAliasFromInput(canonical, inputEl) {
  if (!inputEl) return;
  const val = inputEl.value.trim();
  if (!val) return;

  if (!Array.isArray(currentCisMappings[canonical])) {
    currentCisMappings[canonical] = [];
  }

  if (currentCisMappings[canonical].includes(val)) {
    alert(`La variante "${val}" ya se encuentra registrada para la sede "${canonical}".`);
    return;
  }

  currentCisMappings[canonical].push(val);
  inputEl.value = "";
  renderCisCards(document.getElementById("searchCisMappings") ? document.getElementById("searchCisMappings").value : "");
  showToast(`Variante "${val}" agregada a ${canonical}.`);
}

function removeCisAlias(canonical, alias) {
  if (Array.isArray(currentCisMappings[canonical])) {
    currentCisMappings[canonical] = currentCisMappings[canonical].filter(a => a !== alias);
    renderCisCards(document.getElementById("searchCisMappings") ? document.getElementById("searchCisMappings").value : "");
  }
}

// --- PESTAÑA 1: PROBAR CONEXIÓN SQL SERVER ---
async function testDbConnection() {
  const statusEl = document.getElementById("cfgDbStatus");
  const btn = document.getElementById("btnTestDb");
  if (!statusEl) return;

  const server = (document.getElementById("cfgDbHost")?.value || "").trim();
  const port = (document.getElementById("cfgDbPort")?.value || "1433").trim();
  const username = (document.getElementById("cfgDbUser")?.value || "").trim();
  const password = (document.getElementById("cfgDbPassword")?.value || "").trim();
  const agendaweb = (document.getElementById("cfgDbAgenda")?.value || "BDAGENDAWEB").trim();
  const svces = (document.getElementById("cfgDbSvces")?.value || "BDSVCES").trim();
  const sap = (document.getElementById("cfgDbSap")?.value || "BDSAP").trim();

  statusEl.className = "config-status-tag loading";
  statusEl.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Probando conexión SQL...`;
  if (btn) btn.disabled = true;

  try {
    const res = await fetch("/api/config/test_db", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        database: {
          server,
          port,
          username,
          password,
          databases: { agendaweb, svces, sap }
        }
      })
    });

    const data = await res.json();
    if (data.success) {
      statusEl.className = "config-status-tag success";
      statusEl.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${escapeHtml(data.message || "Conexión exitosa a SQL Server")}`;
    } else {
      statusEl.className = "config-status-tag error";
      statusEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Error: ${escapeHtml(data.message || "Fallo de conexión")}`;
    }
  } catch (err) {
    statusEl.className = "config-status-tag error";
    statusEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Error de red al probar conexión`;
  } finally {
    if (btn) btn.disabled = false;
  }
}

// --- PESTAÑA 4: CONEXIÓN Y PUSH A GITHUB ---
async function testGithubConnection() {
  const statusEl = document.getElementById("cfgGhStatus");
  const btn = document.getElementById("btnTestGithub");
  if (!statusEl) return;

  const repo = (document.getElementById("cfgGhRepo")?.value || "unionsaludvida2/cierredehistorias").trim();
  const token = (document.getElementById("cfgGhToken")?.value || "").trim();

  if (!token) {
    statusEl.className = "config-status-tag error";
    statusEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Ingrese un Personal Access Token (PAT)`;
    return;
  }

  statusEl.className = "config-status-tag loading";
  statusEl.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Verificando conexión GitHub API...`;
  if (btn) btn.disabled = true;

  try {
    const res = await fetch("/api/config/test_github", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ repo, token })
    });

    const data = await res.json();
    if (data.success) {
      statusEl.className = "config-status-tag success";
      statusEl.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${escapeHtml(data.message || "Conexión a GitHub exitosa")}`;
    } else {
      statusEl.className = "config-status-tag error";
      statusEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Error: ${escapeHtml(data.message || "Fallo de autenticación")}`;
    }
  } catch (err) {
    statusEl.className = "config-status-tag error";
    statusEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Error de red al conectar con GitHub API`;
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function pushChangesToGithub() {
  const repo = (document.getElementById("cfgGhRepo")?.value || "unionsaludvida2/cierredehistorias").trim();
  const branch = (document.getElementById("cfgGhBranch")?.value || "main").trim();
  const token = (document.getElementById("cfgGhToken")?.value || "").trim();
  const commitMsg = (document.getElementById("cfgGhCommitMsg")?.value || "Actualización de configuración y reglas desde panel local").trim();

  if (!token) {
    alert("Debe ingresar un Personal Access Token (PAT) de GitHub para autorizar la sincronización.");
    switchConfigTab("github");
    const tokEl = document.getElementById("cfgGhToken");
    if (tokEl) tokEl.focus();
    return;
  }

  // Lista de archivos seleccionados
  const files = [];
  if (document.getElementById("ghSyncFile_config")?.checked) files.push("config.json");
  if (document.getElementById("ghSyncFile_appjs")?.checked) files.push("static/app.js");
  if (document.getElementById("ghSyncFile_styles")?.checked) files.push("static/styles.css");
  if (document.getElementById("ghSyncFile_index")?.checked) files.push("index.html");

  if (files.length === 0) {
    alert("Seleccione al menos un archivo para subir a GitHub.");
    return;
  }

  if (!confirm(`¿Confirma que desea sincronizar y subir los siguientes ${files.length} archivo(s) directamente al repositorio GitHub:\n${repo} (rama ${branch})?\n\n- ${files.join('\n- ')}`)) {
    return;
  }

  const logBox = document.getElementById("cfgGhLogBox");
  const logConsole = document.getElementById("cfgGhLogConsole");
  const btnPush = document.getElementById("btnPushGithub");

  if (logBox) logBox.style.display = "block";
  if (logConsole) logConsole.innerText = `[${new Date().toLocaleTimeString()}] Guardando configuraciones locales en disco...\n`;
  if (btnPush) {
    btnPush.disabled = true;
    btnPush.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Subiendo a GitHub...`;
  }

  try {
    // Primero, guardar las configuraciones actuales en disco silenciosamente
    await saveConfigDataSilently();
    if (logConsole) logConsole.innerText += `[${new Date().toLocaleTimeString()}] Iniciando commit y push hacia GitHub API...\n`;

    const res = await fetch("/api/config/push_github", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        files,
        commit_message: commitMsg
      })
    });

    const data = await res.json();
    if (logConsole) {
      const items = data.details || data.results || [];
      if (Array.isArray(items)) {
        items.forEach(r => {
          const mark = r.success ? "✔" : "✖";
          const shaText = r.commit_sha ? ` (Commit: ${r.commit_sha.substring(0, 7)})` : "";
          const msg = r.message || (r.success ? "Actualizado exitosamente" : (r.error || "Error"));
          logConsole.innerText += `[${new Date().toLocaleTimeString()}] ${mark} ${r.file}: ${msg}${shaText}\n`;
        });
      }
      if (data.success) {
        logConsole.innerText += `[${new Date().toLocaleTimeString()}] Proceso de subida completado con éxito.\n`;
        showToast("¡Archivos sincronizados con GitHub exitosamente!");
      } else {
        logConsole.innerText += `[${new Date().toLocaleTimeString()}] Hubo errores en uno o más archivos: ${data.message || ''}\n`;
        showToast("Atención: Revisar log de subida a GitHub.");
      }
    }
  } catch (err) {
    if (logConsole) logConsole.innerText += `[${new Date().toLocaleTimeString()}] ERROR de comunicación: ${err.message}\n`;
    showToast("Error de conexión al subir a GitHub.");
  } finally {
    if (btnPush) {
      btnPush.disabled = false;
      btnPush.innerHTML = `<i class="fa-solid fa-cloud-arrow-up"></i> Sincronizar Código / Reglas Ahora`;
    }
  }
}

// Subida quincenal independiente de archivos JSON de caché estático (static/api/*.json)
async function pushCacheFilesToGithub() {
  const repo = (document.getElementById("cfgGhRepo")?.value || "unionsaludvida2/cierredehistorias").trim();
  const branch = (document.getElementById("cfgGhBranch")?.value || "main").trim();
  const token = (document.getElementById("cfgGhToken")?.value || "").trim();

  if (!repo || !token) {
    alert("Por favor ingrese el Repositorio y el Token de Acceso (PAT) en los campos superiores antes de sincronizar.");
    return;
  }

  const files = [];
  if (document.getElementById("ghSyncCache_ultimo")?.checked) files.push("static/api/dashboard_ultimo_mes.json");
  if (document.getElementById("ghSyncCache_previas")?.checked) files.push("static/api/dashboard_fechas_previas.json");
  if (document.getElementById("ghSyncCache_ambos")?.checked) files.push("static/api/dashboard_ambos.json");
  if (document.getElementById("ghSyncCache_alias")?.checked) files.push("static/api/dashboard.json");

  if (files.length === 0) {
    alert("Por favor seleccione al menos un archivo JSON de caché para actualizar.");
    return;
  }

  const refreshLocal = document.getElementById("ghSyncCache_refreshLocal")?.checked !== false;

  const confirmMsg = `¿Confirma que desea sincronizar y reescribir los siguientes ${files.length} archivo(s) de caché de contingencia en GitHub?\n${repo} (rama ${branch}):\n\n- ${files.join('\n- ')}\n\n${refreshLocal ? '*(Los archivos serán previamente regenerados desde los datos locales para asegurar información fresca)*\n\n' : ''}Nota: La subida puede tomar entre 20 y 45 segundos debido al tamaño de los datos.`;

  if (!confirm(confirmMsg)) {
    return;
  }

  const logBox = document.getElementById("cfgGhLogBox");
  const logConsole = document.getElementById("cfgGhLogConsole");
  const btnPushCache = document.getElementById("btnPushCacheGithub");

  if (logBox) logBox.style.display = "block";
  if (logConsole) {
    logConsole.innerText = `[${new Date().toLocaleTimeString()}] Iniciando proceso de actualización quincenal de JSON de caché...\n`;
    if (refreshLocal) {
      logConsole.innerText += `[${new Date().toLocaleTimeString()}] Compilando y verificando frescura de datos en static/api/*.json...\n`;
    }
  }

  if (btnPushCache) {
    btnPushCache.disabled = true;
    btnPushCache.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Subiendo y Reescribiendo Caché en GitHub...`;
  }

  try {
    await saveConfigDataSilently();

    const commitMsg = `Actualización quincenal de datos de caché estático (${new Date().toLocaleDateString('es-CO')})`;

    const res = await fetch("/api/config/push_github_cache", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        files,
        refresh_local: refreshLocal,
        commit_message: commitMsg
      })
    });

    const data = await res.json();
    if (logConsole) {
      const items = data.details || data.results || [];
      if (Array.isArray(items)) {
        items.forEach(r => {
          const mark = r.success ? "✔" : "✖";
          const shaText = r.commit_sha ? ` (Commit: ${r.commit_sha.substring(0, 7)})` : "";
          const sizeMb = r.size_bytes ? ` [${(r.size_bytes / (1024 * 1024)).toFixed(2)} MB]` : "";
          const msg = r.success ? "Sobrescrito con éxito" : (r.error || "Error al subir");
          logConsole.innerText += `[${new Date().toLocaleTimeString()}] ${mark} ${r.file}${sizeMb}: ${msg}${shaText}\n`;
        });
      }

      if (data.success) {
        logConsole.innerText += `[${new Date().toLocaleTimeString()}] ✔ ¡Todos los archivos de caché fueron actualizados en GitHub exitosamente!\n`;
        showToast("¡Archivos de caché actualizados en GitHub!");
      } else {
        logConsole.innerText += `[${new Date().toLocaleTimeString()}] ✖ Uno o más archivos de caché tuvieron advertencias.\n`;
        showToast("Atención: Revise el log de subida de caché.");
      }
    }
  } catch (err) {
    if (logConsole) logConsole.innerText += `[${new Date().toLocaleTimeString()}] ERROR de comunicación: ${err.message}\n`;
    showToast("Error de conexión al subir caché a GitHub.");
  } finally {
    if (btnPushCache) {
      btnPushCache.disabled = false;
      btnPushCache.innerHTML = `<i class="fa-solid fa-cloud-arrow-up"></i> Actualizar y Reescribir JSON de Caché en GitHub (Quincenal)`;
    }
  }
}

// Guardado silencioso en backend para asegurar que los archivos en disco están al día antes de push
async function saveConfigDataSilently() {
  const dbPayload = collectDbConfigPayload();
  const publicPayload = collectPublicConfigPayload();
  await fetch("/api/config", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      db_config: dbPayload,
      config: publicPayload
    })
  });
}

function collectDbConfigPayload() {
  return {
    database: {
      server: (document.getElementById("cfgDbHost")?.value || "172.200.6.135").trim(),
      port: (document.getElementById("cfgDbPort")?.value || "1433").trim(),
      username: (document.getElementById("cfgDbUser")?.value || "gesis").trim(),
      password: (document.getElementById("cfgDbPassword")?.value || "").trim(),
      driver: loadedSystemConfig?.db_config?.database?.driver || "ODBC Driver 17 for SQL Server",
      databases: {
        agendaweb: (document.getElementById("cfgDbAgenda")?.value || "BDAGENDAWEB").trim(),
        svces: (document.getElementById("cfgDbSvces")?.value || "BDSVCES").trim(),
        sap: (document.getElementById("cfgDbSap")?.value || "BDSAP").trim()
      }
    },
    github: {
      repo: (document.getElementById("cfgGhRepo")?.value || "unionsaludvida2/cierredehistorias").trim(),
      branch: (document.getElementById("cfgGhBranch")?.value || "main").trim(),
      token: (document.getElementById("cfgGhToken")?.value || "").trim()
    }
  };
}

function collectPublicConfigPayload() {
  const existing = (loadedSystemConfig && loadedSystemConfig.config) ? loadedSystemConfig.config : {};
  return {
    ...existing,
    text_cleaning_rules: currentCleaningRules,
    cis_mappings: currentCisMappings
  };
}

// Guardar configuración general con o sin reprocesamiento ETL
async function saveConfigData(reprocessAfter = false) {
  const btnSaveOnly = document.getElementById("btnSaveOnly");
  const btnSaveReprocess = document.getElementById("btnSaveReprocess");

  const origSaveOnlyText = btnSaveOnly ? btnSaveOnly.innerHTML : "";
  const origSaveRepText = btnSaveReprocess ? btnSaveReprocess.innerHTML : "";

  if (btnSaveOnly) btnSaveOnly.disabled = true;
  if (btnSaveReprocess) btnSaveReprocess.disabled = true;

  if (reprocessAfter && btnSaveReprocess) {
    btnSaveReprocess.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Guardando y Reprocesando...`;
  } else if (btnSaveOnly) {
    btnSaveOnly.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Guardando...`;
  }

  try {
    const dbPayload = collectDbConfigPayload();
    const publicPayload = collectPublicConfigPayload();

    const res = await fetch("/api/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        db_config: dbPayload,
        config: publicPayload
      })
    });

    const data = await res.json();
    if (data.success) {
      loadedSystemConfig = data;

      if (reprocessAfter) {
        // Disparar ETL en segundo plano
        fetch("/api/config/apply_etl", { method: "POST" });
        showToast("Configuración guardada y reprocesamiento ETL iniciado.");
        closeConfigModal();
        // Recargar datos locales en el dashboard tras breve espera
        setTimeout(() => {
          cachedDashboardByPeriodo = {};
          fetchDashboardData(true);
        }, 2000);
      } else {
        showToast("Configuración guardada exitosamente.");
        closeConfigModal();
      }
    } else {
      alert("Error al guardar configuración: " + (data.error || "Fallo desconocido"));
    }
  } catch (err) {
    console.error("Error al guardar configuración:", err);
    alert("Error de conexión al intentar guardar la configuración.");
  } finally {
    if (btnSaveOnly) {
      btnSaveOnly.disabled = false;
      btnSaveOnly.innerHTML = origSaveOnlyText;
    }
    if (btnSaveReprocess) {
      btnSaveReprocess.disabled = false;
      btnSaveReprocess.innerHTML = origSaveRepText;
    }
  }
}

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeJsString(str) {
  if (str === null || str === undefined) return "";
  return String(str).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

async function triggerManualSync(force = false) {
  const btn = document.getElementById("btnManualSync");
  const btnForce = document.getElementById("btnForceSync");
  if (!btn && !btnForce) return;

  const originalContent = btn ? btn.innerHTML : "";
  const originalForceContent = btnForce ? btnForce.innerHTML : "";

  if (btn) btn.disabled = true;
  if (btnForce) btnForce.disabled = true;

  if (force) {
    if (btnForce) btnForce.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Extrayendo SQL...`;
    if (btn) btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Sincronizando SQL...`;
  } else {
    if (btn) btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Verificando BD...`;
  }

  try {
    const res = await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ force: !!force })
    });

    const data = await res.json();
    if (data.success) {
      if (data.updated) {
        alert(data.message + (data.total_pendientes !== undefined ? `\n\nTotal pendientes activas: ${data.total_pendientes.toLocaleString('es-CO')}` : ''));
        cachedDashboardByPeriodo = {};
        try { await AgendaDB.clearDashboardCache(); } catch (e) {}
        isUserSearching = false;
        const sDetalle = document.getElementById("searchDetalleCitas") || document.getElementById("searchDetalle");
        if (sDetalle) sDetalle.value = "";
        const bClear = document.getElementById("btnClearSearchDetalle");
        if (bClear) bClear.style.display = "none";
        await fetchDashboardData(true);
      } else {
        const wantForce = confirm(
          `${data.message}\n\n(Último registro en BD: ${data.max_fecha || 'N/A'})\n\n¿Desea FORZAR una extracción y sincronización completa desde el servidor SQL ahora?`
        );
        if (wantForce) {
          if (btn) {
            btn.disabled = false;
            btn.innerHTML = originalContent;
          }
          if (btnForce) {
            btnForce.disabled = false;
            btnForce.innerHTML = originalForceContent;
          }
          await triggerManualSync(true);
          return;
        }
      }
    } else {
      alert("Atención: " + (data.message || "No se pudo completar el chequeo en SQL Server."));
    }
  } catch (err) {
    console.error("Error en sincronización manual:", err);
    alert("Error de conexión al intentar verificar la base de datos.");
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = originalContent;
    }
    if (btnForce) {
      btnForce.disabled = false;
      btnForce.innerHTML = originalForceContent;
    }
  }
}

// =========================================================================
// TARJETAS KPI EJECUTIVAS Y FILTROS RÁPIDOS
// =========================================================================

function renderKpiCards(data) {
  if (!data) return;
  const kpis = data.kpis || { pendientes: 0, gestionadas: 0, pct_cobertura: 0 };
  const items = data.detalle_pendientes || [];

  // 1. Total Pendientes
  const totalValEl = document.getElementById("kpiValPendientes") || document.getElementById("kpiTotalPendientes");
  const totalSubEl = document.getElementById("kpiSubPendientes");
  if (totalValEl) totalValEl.innerText = (kpis.pendientes !== undefined ? kpis.pendientes : items.length).toLocaleString('es-CO');
  if (totalSubEl) totalSubEl.innerText = "Período seleccionado";

  // 2. Médicos con pendientes
  const medicosValEl = document.getElementById("kpiValMedicos");
  const medicosSubEl = document.getElementById("kpiSubMedicos");
  const medicosCount = new Set(items.map(it => it.profesional).filter(Boolean)).size;
  if (medicosValEl) medicosValEl.innerText = medicosCount.toLocaleString('es-CO');
  if (medicosSubEl) medicosSubEl.innerText = "Profesionales asistenciales";

  // 3. Sede con mayor rezago
  const topSedeEl = document.getElementById("kpiValTopSede") || document.getElementById("kpiTopSedeNombre");
  const topSedeSub = document.getElementById("kpiSubTopSede") || document.getElementById("kpiTopSedePendientes");
  const sedes = data.sedes_summary || [];
  if (sedes.length > 0) {
    const top = sedes[0];
    window._topSedeName = top["NOMBRE IPS"];
    if (topSedeEl) topSedeEl.innerText = top["NOMBRE IPS"] || "-";
    if (topSedeSub) topSedeSub.innerText = `${(top.pendientes || 0).toLocaleString('es-CO')} pendientes`;
  } else {
    window._topSedeName = null;
    if (topSedeEl) topSedeEl.innerText = "-";
    if (topSedeSub) topSedeSub.innerText = "0 pendientes";
  }

  // 4. % Avance de Auditoría (Auditorías realizadas / Total de reportes pendientes reportados en SQL)
  const avanceValEl = document.getElementById("kpiValAvance") || document.getElementById("kpiAuditadas");
  const avanceProgEl = document.getElementById("kpiProgressBar");
  const avanceSedesList = data.avance_auditorias_sedes || [];
  let totalAudCohort = avanceSedesList.reduce((acc, s) => acc + Number(s.gestionadas || 0), 0);
  const totalSinAudCohort = (kpis.sin_auditar !== undefined)
    ? Number(kpis.sin_auditar)
    : items.filter(it => !isConfirmedPendingAudit(it)).length;
  const totalSqlPendientes = totalAudCohort + totalSinAudCohort;
  const pctAvance = totalSqlPendientes > 0 ? ((totalAudCohort / totalSqlPendientes) * 100).toFixed(1) : "0.0";
  if (avanceValEl) avanceValEl.innerText = `${pctAvance}%`;
  if (avanceProgEl) avanceProgEl.style.width = `${Math.min(100, Math.max(0, parseFloat(pctAvance)))}%`;

  // 5. Historias Auditadas (Cantidad de auditorías realizadas en el período según fecha de gestión)
  const auditValEl = document.getElementById("kpiValAuditadas") || document.getElementById("kpiValMoraCritica");
  const auditSubEl = document.getElementById("kpiSubAuditadas") || document.getElementById("kpiSubMoraCritica");
  let totalAuditadasPorGestion = 0;
  if (typeof getFilteredFeedbackList === "function") {
    const fbl = getFilteredFeedbackList();
    totalAuditadasPorGestion = fbl ? fbl.length : 0;
  }
  if (auditValEl) auditValEl.innerText = Number(totalAuditadasPorGestion).toLocaleString('es-CO');
  if (auditSubEl) auditSubEl.innerText = "En el período seleccionado";
}

function filterByTopSede() {
  if (!window._topSedeName) return;
  currentFilters.sede = [window._topSedeName];
  updateMultiSelectTriggerLabel('sede');
  currentPage = 1;
  renderCurrentDataState();
}

function setQuickFilter(filterKey) {
  if (filterKey === "all") {
    currentQuickFilters.clear();
  } else {
    if (currentQuickFilters.has(filterKey)) {
      currentQuickFilters.delete(filterKey);
    } else {
      currentQuickFilters.add(filterKey);
    }
  }

  if (currentQuickFilters.size === 0) {
    currentQuickFilter = "all";
  } else if (currentQuickFilters.size === 1) {
    currentQuickFilter = Array.from(currentQuickFilters)[0];
  } else {
    currentQuickFilter = Array.from(currentQuickFilters).join(",");
  }

  document.querySelectorAll(".quick-pill").forEach(p => {
    const q = p.dataset.qfilter;
    if (q === "all") {
      p.classList.toggle("active", currentQuickFilters.size === 0);
    } else {
      p.classList.toggle("active", currentQuickFilters.has(q));
    }
  });

  currentPage = 1;
  renderCurrentDataState();
}

async function onCustomDateRangeChange() {
  const df = document.getElementById("dateFrom");
  const dt = document.getElementById("dateTo");
  currentFilters.dateFrom = df ? df.value : "";
  currentFilters.dateTo = dt ? dt.value : "";
  userHasCustomDateFilter = true;

  // Desconflicto inteligente: si el rango manual de fechas seleccionado se amplía
  // más allá del día 15, limpiar filtros de Quincena y Día que pudieran recortar los datos
  if (currentFilters.dateTo) {
    const pTo = currentFilters.dateTo.split("-");
    if (pTo.length === 3) {
      const dToNum = parseInt(pTo[2], 10);
      if (dToNum > 15 && currentFilters.quincena && currentFilters.quincena.length > 0) {
        currentFilters.quincena = [];
        updateMultiSelectTriggerLabel('quincena');
        const qBox = document.getElementById("msBox_quincena");
        if (qBox) {
          const searchInput = document.getElementById("msSearch_quincena");
          renderMultiSelectOptions('quincena', searchInput ? searchInput.value : "");
        }
      }
      if (dToNum > 15 && currentFilters.dia && currentFilters.dia.length > 0) {
        const allLe15 = currentFilters.dia.every(d => Number(d) <= 15);
        if (allLe15) {
          currentFilters.dia = [];
          updateMultiSelectTriggerLabel('dia');
          const dBox = document.getElementById("msBox_dia");
          if (dBox) {
            const searchInput = document.getElementById("msSearch_dia");
            renderMultiSelectOptions('dia', searchInput ? searchInput.value : "");
          }
        }
      }
    }
  }

  // Si la fecha inicial seleccionada es anterior al último mes cargado o se consulta todo el historial, cambiar dinámicamente a "ambos" para disponer de todos los datos
  const latestStart = (dynamicLatestMonthRange && dynamicLatestMonthRange.dateFrom) || (typeof computeDefaultDateRange === "function" ? computeDefaultDateRange().dateFrom : "2026-10-01");
  const needsAllHistory = !currentFilters.dateFrom || (currentFilters.dateFrom < latestStart);
  if (needsAllHistory && (currentFilters.periodo !== "ambos" || currentLoadedDataset !== "ambos")) {
    currentFilters.periodo = "ambos";
    if (typeof showToast === "function") showToast("Cargando historial completo de historias...");
    await fetchDashboardData();
    return;
  }
  currentPage = 1;
  renderCurrentDataState();
}

// =========================================================================
// FILTROS FAVORITOS (LOCALSTORAGE)
// =========================================================================

const FAVORITE_FILTER_KEY = "agendaweb_favorite_filters";

function checkFavoriteFilterButton() {
  const btnApply = document.getElementById("btnApplyFavoriteFilter");
  if (!btnApply) return;
  try {
    const saved = localStorage.getItem(FAVORITE_FILTER_KEY);
    btnApply.style.display = saved ? "inline-flex" : "none";
  } catch (e) {
    btnApply.style.display = "none";
  }
}

function saveFavoriteFilter() {
  try {
    const toSave = {
      periodo: currentFilters.periodo,
      ano: [...(currentFilters.ano || [])],
      mes: [...(currentFilters.mes || [])],
      dia: [...(currentFilters.dia || [])],
      quincena: [...(currentFilters.quincena || [])],
      sede: [...(currentFilters.sede || [])],
      programa: [...(currentFilters.programa || [])],
      profesional: [...(currentFilters.profesional || [])],
      estado_phc: [...(currentFilters.estado_phc || [])],
      dateFrom: currentFilters.dateFrom || "",
      dateTo: currentFilters.dateTo || "",
      quickFilter: currentQuickFilter,
      quickFilters: Array.from(currentQuickFilters)
    };
    localStorage.setItem(FAVORITE_FILTER_KEY, JSON.stringify(toSave));
    checkFavoriteFilterButton();
    showToast("⭐ Filtros actuales guardados como favoritos");
  } catch (e) {
    alert("No fue posible guardar los filtros favoritos.");
  }
}

function applyFavoriteFilter() {
  try {
    const savedStr = localStorage.getItem(FAVORITE_FILTER_KEY);
    if (!savedStr) {
      alert("No hay filtros favoritos guardados.");
      return;
    }
    const saved = JSON.parse(savedStr);
    currentFilters.periodo = saved.periodo || "ultimo_mes";
    ['ano', 'mes', 'dia', 'quincena', 'sede', 'programa', 'profesional', 'estado_phc'].forEach(k => {
      currentFilters[k] = Array.isArray(saved[k]) ? [...saved[k]] : [];
    });
    currentFilters.dateFrom = saved.dateFrom || "";
    currentFilters.dateTo = saved.dateTo || "";
    const df = document.getElementById("dateFrom");
    const dt = document.getElementById("dateTo");
    if (df) df.value = currentFilters.dateFrom;
    if (dt) dt.value = currentFilters.dateTo;

    if (saved.quickFilters && Array.isArray(saved.quickFilters)) {
      currentQuickFilters = new Set(saved.quickFilters);
    } else if (saved.quickFilter && saved.quickFilter !== "all") {
      currentQuickFilters = new Set(saved.quickFilter.split(",").filter(Boolean));
    } else {
      currentQuickFilters.clear();
    }
    currentQuickFilter = currentQuickFilters.size === 0 ? "all" : (currentQuickFilters.size === 1 ? Array.from(currentQuickFilters)[0] : Array.from(currentQuickFilters).join(","));
    document.querySelectorAll(".quick-pill").forEach(p => {
      const q = p.dataset.qfilter;
      if (q === "all") {
        p.classList.toggle("active", currentQuickFilters.size === 0);
      } else {
        p.classList.toggle("active", currentQuickFilters.has(q));
      }
    });

    ['ano', 'mes', 'dia', 'quincena', 'sede', 'programa', 'profesional', 'estado_phc'].forEach(k => {
      updateMultiSelectTriggerLabel(k);
    });

    const latestStart = (dynamicLatestMonthRange && dynamicLatestMonthRange.dateFrom) || (typeof computeDefaultDateRange === "function" ? computeDefaultDateRange().dateFrom : "2026-10-01");
    const needsAllHistory = currentFilters.periodo === "ambos" || (!currentFilters.dateFrom || currentFilters.dateFrom < latestStart);
    if (needsAllHistory && currentLoadedDataset !== "ambos") {
      currentFilters.periodo = "ambos";
      if (typeof showToast === "function") showToast("Cargando historial completo...");
      fetchDashboardData();
      return;
    }
    currentPage = 1;
    renderCurrentDataState();
    showToast("⭐ Filtros favoritos aplicados exitosamente");
  } catch (e) {
    console.error("Error al aplicar filtros favoritos:", e);
    alert("Error al cargar los filtros favoritos.");
  }
}

// =========================================================================
// SELECCIÓN GLOBAL MULTI-PÁGINA
// =========================================================================

function selectAllFilteredCitasGlobal() {
  isGlobalSelectionActive = true;
  filteredDetalleData.forEach(item => {
    selectedCitasSet.add(String(item.id_cita));
  });
  renderTblDetallePage();
  showToast(`✅ ${filteredDetalleData.length.toLocaleString('es-CO')} citas seleccionadas globalmente`);
}

function clearGlobalSelection() {
  isGlobalSelectionActive = false;
  selectedCitasSet.clear();
  const checkAll = document.getElementById("checkAllDetalle");
  if (checkAll) {
    checkAll.checked = false;
    checkAll.indeterminate = false;
  }
  updateGlobalSelectionBanner();
  updateBulkActionButton();
  renderTblDetallePage();
}

// =========================================================================
// PERSONALIZADOR DE COLUMNAS VISIBLES (COLUMN PICKER)
// =========================================================================

function toggleColumnPicker(e) {
  if (e) e.stopPropagation();
  const popover = document.getElementById("columnPickerPopover");
  if (!popover) return;
  const wasOpen = popover.classList.contains("open");
  popover.classList.toggle("open", !wasOpen);
}

function toggleColumnVisibility(colName, isVisible) {
  columnVisibility[colName] = !!isVisible;
  try {
    localStorage.setItem("agendaweb_column_prefs", JSON.stringify(columnVisibility));
  } catch (e) { }
  applyColumnVisibility();
}

function applyColumnVisibility() {
  Object.keys(columnVisibility).forEach(col => {
    const chk = document.getElementById(`chkCol_${col}`);
    if (chk) chk.checked = columnVisibility[col];
  });

  const table = document.getElementById("tblDetalle");
  if (!table) return;

  const colClasses = {
    hora: ".col-hora",
    sede: ".col-sede",
    doc: ".col-doc",
    programa: ".col-programa",
    estado_phc: ".col-estado-phc"
  };

  Object.entries(colClasses).forEach(([col, selector]) => {
    const show = columnVisibility[col] !== false;
    table.querySelectorAll(selector).forEach(el => {
      el.style.display = show ? "" : "none";
    });
  });
}

// =========================================================================
// ALTERNANCIA Y VISTAS DE GRÁFICOS (MORA Y AVANCE APILADO)
// =========================================================================

function switchChartProgramasMode(mode) {
  chartProgramasMode = "programas";
  renderCurrentDataState();
}

function renderChartMoraDistribution(items) {
  const canvas = document.getElementById("chartProgramas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (chartProgramasInst) chartProgramasInst.destroy();

  const brackets = {
    "<= 7 días (Reciente)": 0,
    "8 - 15 días (Moderada)": 0,
    "16 - 30 días (Alta)": 0,
    "> 30 días (Mora Crítica)": 0
  };

  items.forEach(it => {
    const m = calculateMoraDias(it.fecha);
    if (m.dias <= 7) brackets["<= 7 días (Reciente)"]++;
    else if (m.dias <= 15) brackets["8 - 15 días (Moderada)"]++;
    else if (m.dias <= 30) brackets["16 - 30 días (Alta)"]++;
    else brackets["> 30 días (Mora Crítica)"]++;
  });

  const labels = Object.keys(brackets);
  const dataVals = Object.values(brackets);
  const bgColors = ["#10b981", "#f59e0b", "#f97316", "#ef4444"];

  chartProgramasInst = new Chart(ctx, {
    type: "bar",
    data: {
      labels: labels,
      datasets: [{
        label: "Citas Pendientes",
        data: dataVals,
        backgroundColor: bgColors,
        borderRadius: 6,
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        datalabels: {
          anchor: 'end',
          align: 'top',
          color: currentTheme === 'dark' ? '#cbd5e1' : '#334155',
          font: { weight: 'bold', size: 11 },
          formatter: (v) => v > 0 ? v.toLocaleString('es-CO') : ''
        },
        tooltip: {
          callbacks: {
            label: (ctx) => ` Citas: ${ctx.parsed.y.toLocaleString('es-CO')}`
          }
        }
      },
      scales: {
        x: {
          ticks: { color: currentTheme === 'dark' ? '#94a3b8' : '#64748b', font: { size: 10.5 } },
          grid: { display: false }
        },
        y: {
          ticks: { color: currentTheme === 'dark' ? '#94a3b8' : '#64748b' },
          grid: { color: currentTheme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)' }
        }
      }
    },
    plugins: getChartPlugins()
  });
}

function switchChartSedesMode(mode) {
  chartSedesMode = (mode === "avance") ? "avance" : "total";
  const btnT = document.getElementById("btnChartSedesTotal");
  const btnA = document.getElementById("btnChartSedesStacked");
  const btnV = document.getElementById("btnChartSedesVsTotal");
  if (btnT) btnT.classList.toggle("active", chartSedesMode === "total");
  if (btnA) btnA.classList.toggle("active", chartSedesMode === "avance");
  if (btnV) btnV.classList.remove("active");
  renderCurrentDataState();
}

function renderChartSedesStacked(sedesData) {
  const canvas = document.getElementById("chartSedesPct");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (chartSedesPctInst) chartSedesPctInst.destroy();

  const list = [...(sedesData || [])].filter(s => (s.pendientes || 0) > 0);
  list.sort((a, b) => (b.pendientes || 0) - (a.pendientes || 0));

  const wrapper = document.getElementById("wrapperChartSedesPct");
  if (wrapper) {
    const calcHeight = Math.max(340, list.length * 28);
    wrapper.style.height = `${calcHeight}px`;
    canvas.style.height = `${calcHeight}px`;
  }

  const labels = list.map(s => normalizeSedeName(s["NOMBRE IPS"] || s.sede || "Desconocida"));
  const gestionadas = list.map(s => s.gestionadas || 0);
  const sinAuditar = list.map(s => s.sin_auditar !== undefined ? s.sin_auditar : Math.max(0, s.pendientes - (s.gestionadas || 0)));

  chartSedesPctInst = new Chart(ctx, {
    type: "bar",
    plugins: getChartPlugins(),
    data: {
      labels: labels,
      datasets: [
        {
          label: "Auditadas",
          data: gestionadas,
          backgroundColor: "#10b981",
          borderRadius: 4
        },
        {
          label: "Sin Auditar",
          data: sinAuditar,
          backgroundColor: "#f59e0b",
          borderRadius: 4
        }
      ]
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      layout: {
        padding: { left: 14, right: 40, top: 4, bottom: 4 }
      },
      onClick: (e, activeElements) => {
        if (activeElements.length > 0) {
          const index = activeElements[0].index;
          const clickedSede = labels[index];
          toggleFilter("sede", clickedSede);
        }
      },
      scales: {
        x: {
          stacked: true,
          ticks: { color: currentTheme === 'dark' ? '#94a3b8' : '#64748b', font: { size: 9.5 } },
          grid: { color: currentTheme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)' }
        },
        y: {
          stacked: true,
          afterFit: function (axis) {
            if (axis.width < 145) axis.width = 145;
          },
          ticks: { color: currentTheme === 'dark' ? '#cbd5e1' : '#1e293b', font: { size: 9.5, weight: '600' }, padding: 6 },
          grid: { display: false }
        }
      },
      plugins: {
        legend: {
          position: "top",
          labels: { color: currentTheme === 'dark' ? '#cbd5e1' : '#334155', boxWidth: 12 }
        },
        datalabels: {
          display: true,
          anchor: 'center',
          align: 'center',
          color: '#ffffff',
          font: { weight: 'bold', size: 9.5 },
          formatter: (v) => (v > 0 ? v.toLocaleString('es-CO') : '')
        }
      }
    }
  });
}

function switchChartMesesMode(mode) {
  chartMesesMode = (mode === "avance") ? "avance" : "total";
  const btnT = document.getElementById("btnChartMesesTotal");
  const btnA = document.getElementById("btnChartMesesStacked");
  const btnV = document.getElementById("btnChartMesesVsTotal");
  if (btnT) btnT.classList.toggle("active", chartMesesMode === "total");
  if (btnA) btnA.classList.toggle("active", chartMesesMode === "avance");
  if (btnV) btnV.classList.remove("active");
  renderCurrentDataState();
}

function renderChartMesesStacked(mesesData) {
  const canvas = document.getElementById("chartMeses");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (chartMesesInst) chartMesesInst.destroy();

  if (!mesesData || mesesData.length === 0) return;

  const labels = mesesData.map(m => m["Nombre del mes"]);
  const gestionadas = mesesData.map(m => m.gestionadas || 0);
  const sinAuditar = mesesData.map(m => m.sin_auditar !== undefined ? m.sin_auditar : Math.max(0, (m.pendientes || 0) - (m.gestionadas || 0)));

  chartMesesInst = new Chart(ctx, {
    type: "bar",
    data: {
      labels: labels,
      datasets: [
        {
          label: "Auditadas",
          data: gestionadas,
          backgroundColor: "#10b981",
          borderRadius: 4,
          stack: "stack1",
          barPercentage: 0.45,
          categoryPercentage: 0.6
        },
        {
          label: "Sin Auditar",
          data: sinAuditar,
          backgroundColor: "#f59e0b",
          borderRadius: 4,
          stack: "stack1",
          barPercentage: 0.45,
          categoryPercentage: 0.6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: {
        padding: { top: 10, right: 25, bottom: 10, left: 10 }
      },
      onClick: (e, activeElements) => {
        if (activeElements.length > 0) {
          const index = activeElements[0].index;
          const clickedMes = labels[index];
          toggleFilter("mes", clickedMes);
        }
      },
      scales: {
        x: {
          stacked: true,
          ticks: {
            color: currentTheme === 'dark' ? '#94a3b8' : '#1e293b',
            font: { size: 10.5, weight: '600' }
          },
          grid: { display: false }
        },
        y: {
          stacked: true,
          ticks: {
            color: currentTheme === 'dark' ? '#94a3b8' : '#64748b'
          },
          grid: {
            color: currentTheme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)'
          }
        }
      },
      plugins: {
        legend: {
          position: "top",
          labels: {
            color: currentTheme === 'dark' ? '#cbd5e1' : '#334155',
            boxWidth: 12
          }
        },
        datalabels: {
          display: false
        }
      }
    }
  });
}

// =========================================================================
// MODOS DE REPORTE Y GRÁFICOS INDEPENDIENTES DE AVANCE DE AUDITORÍAS (SEDES Y MESES)
// =========================================================================
var avanceSedesMode = 'pct'; // 'pct' (porcentaje 100%) | 'count' (conteo historias)
var avanceMesesMode = 'pct'; // 'pct' (porcentaje 100%) | 'count' (conteo historias)

var lastAvanceSedesData = null;
var lastAvanceMesesData = null;

function setAvanceSedesMode(mode) {
  avanceSedesMode = (mode === 'count') ? 'count' : 'pct';
  const btnP = document.getElementById("btnAvanceSedesPct");
  const btnC = document.getElementById("btnAvanceSedesCount");
  if (btnP) btnP.classList.toggle("active", avanceSedesMode === 'pct');
  if (btnC) btnC.classList.toggle("active", avanceSedesMode === 'count');
  renderChartAvanceAuditoriasSedes(lastAvanceSedesData);
}

function setAvanceMesesMode(mode) {
  avanceMesesMode = (mode === 'count') ? 'count' : 'pct';
  const btnP = document.getElementById("btnAvanceMesesPct");
  const btnC = document.getElementById("btnAvanceMesesCount");
  if (btnP) btnP.classList.toggle("active", avanceMesesMode === 'pct');
  if (btnC) btnC.classList.toggle("active", avanceMesesMode === 'count');
  renderChartAvanceAuditoriasMeses(lastAvanceMesesData);
}

window.setAvanceSedesMode = setAvanceSedesMode;
window.setAvanceMesesMode = setAvanceMesesMode;

var chartAvanceAuditoriasSedesInst = null;
function renderChartAvanceAuditoriasSedes(sedesData) {
  if (sedesData) lastAvanceSedesData = sedesData;
  else sedesData = lastAvanceSedesData;

  const canvas = document.getElementById("chartAvanceAuditoriasSedes");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const list = [...(sedesData || [])].filter(s => ((s.pendientes || s.total || 0) > 0 || (s.gestionadas || 0) > 0));

  // Ordenar el gráfico por porcentaje de historias auditadas, de mayor a menor
  const getSedePctAuditadas = (item) => {
    if (typeof item.pct_gestion === 'number') return item.pct_gestion;
    const a = item.gestionadas || 0;
    const sin = item.sin_auditar !== undefined ? item.sin_auditar : Math.max(0, (item.pendientes || item.total || 0) - a);
    const tot = sin + a;
    return tot > 0 ? (a / tot) * 100 : 0;
  };

  list.sort((a, b) => {
    const pctA = getSedePctAuditadas(a);
    const pctB = getSedePctAuditadas(b);
    if (Math.abs(pctB - pctA) > 0.0001) {
      return pctB - pctA; // De mayor a menor porcentaje de historias auditadas
    }
    const audDiff = (b.gestionadas || 0) - (a.gestionadas || 0);
    if (audDiff !== 0) return audDiff;
    const totA = (a.pendientes || a.total || 0) + (a.gestionadas || 0);
    const totB = (b.pendientes || b.total || 0) + (b.gestionadas || 0);
    if (totB !== totA) return totB - totA;
    const nameA = a["NOMBRE IPS"] || a.sede || "";
    const nameB = b["NOMBRE IPS"] || b.sede || "";
    return nameA.localeCompare(nameB);
  });

  const wrapper = document.getElementById("wrapperChartAvanceAuditoriasSedes");
  if (wrapper) {
    const calcHeight = Math.max(340, list.length * 28);
    wrapper.style.height = `${calcHeight}px`;
    canvas.style.height = `${calcHeight}px`;
  }

  if (list.length === 0) {
    if (chartAvanceAuditoriasSedesInst) chartAvanceAuditoriasSedesInst.destroy();
  chartAvanceAuditoriasSedesInst = new Chart(ctx, {
      type: "bar",
      data: {
        labels: ["Sin historias pendientes registradas en sedes"],
        datasets: [{ label: "Sin Auditar", data: [0], backgroundColor: "#f59e0b" }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
    });
    return;
  }

  const labels = list.map(s => normalizeSedeName(s["NOMBRE IPS"] || s.sede || "Desconocida"));
  const gestionadas = list.map(s => s.gestionadas || 0);
  const sinAuditar = list.map(s => s.sin_auditar !== undefined ? s.sin_auditar : Math.max(0, (s.pendientes || s.total || 0) - (s.gestionadas || 0)));

  const isPctMode = (avanceSedesMode === 'pct');

  let datasetSinAuditarData = [];
  let datasetAuditadasData = [];

  for (let i = 0; i < list.length; i++) {
    const s = sinAuditar[i] || 0;
    const a = gestionadas[i] || 0;
    const tot = s + a;
    if (isPctMode) {
      const pSin = tot > 0 ? (s / tot) * 100 : 0;
      const pAud = tot > 0 ? (a / tot) * 100 : 0;
      datasetSinAuditarData.push(pSin);
      datasetAuditadasData.push(pAud);
    } else {
      datasetSinAuditarData.push(s);
      datasetAuditadasData.push(a);
    }
  }



  if (chartAvanceAuditoriasSedesInst) chartAvanceAuditoriasSedesInst.destroy();
  if (chartAvanceAuditoriasSedesInst) chartAvanceAuditoriasSedesInst.destroy();
  chartAvanceAuditoriasSedesInst = new Chart(ctx, {
    type: "bar",
    plugins: getChartPlugins(),
    data: {
      labels: labels,
      datasets: [
        {
          label: "Auditadas",
          data: datasetAuditadasData,
          backgroundColor: "#10b981",
          borderRadius: 4
        },
        {
          label: "Sin Auditar",
          data: datasetSinAuditarData,
          backgroundColor: "#f59e0b",
          borderRadius: 4
        }
      ]
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      layout: {
        padding: { left: 14, right: 52, top: 4, bottom: 4 }
      },
      onClick: (e, activeElements) => {
        if (activeElements.length > 0) {
          const index = activeElements[0].index;
          const clickedSede = labels[index];
          toggleFilter("sede", clickedSede);
        }
      },
      scales: {
        x: {
          stacked: true,
          max: isPctMode ? 100 : undefined,
          ticks: {
            color: currentTheme === 'dark' ? '#94a3b8' : '#64748b',
            font: { size: 9.5 },
            callback: function(val) {
              return isPctMode ? `${val}%` : val.toLocaleString('es-CO');
            }
          },
          grid: { color: currentTheme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)' }
        },
        y: {
          stacked: true,
          afterFit: function (axis) {
            if (axis.width < 145) axis.width = 145;
          },
          ticks: { color: currentTheme === 'dark' ? '#cbd5e1' : '#1e293b', font: { size: 9.5, weight: '600' }, padding: 6 },
          grid: { display: false }
        }
      },
      plugins: {
        legend: {
          display: false // Inmovilizado en la cabecera sticky superior
        },
        tooltip: {
          callbacks: {
            label: function(item) {
              const idx = item.dataIndex;
              const s = sinAuditar[idx] || 0;
              const a = gestionadas[idx] || 0;
              const tot = s + a;
              const isAud = (item.dataset.label === "Auditadas");
              const countVal = isAud ? a : s;
              const pctVal = tot > 0 ? ((countVal / tot) * 100).toFixed(1) : "0.0";
              return ` ${item.dataset.label}: ${countVal.toLocaleString('es-CO')} (${pctVal}%)`;
            },
            afterBody: function(tooltipItems) {
              const idx = tooltipItems[0].dataIndex;
              const g = gestionadas[idx] || 0;
              const s = sinAuditar[idx] || 0;
              const tot = g + s;
              const pct = tot > 0 ? ((g / tot) * 100).toFixed(1) : "0.0";
              return [
                ` Total presentado sede: ${tot.toLocaleString('es-CO')}`,
                ` % Avance en sede: ${pct}%`
              ];
            }
          }
        },
        datalabels: {
          display: true,
          anchor: 'center',
          align: 'center',
          clip: false,
          color: '#ffffff',
          font: { weight: 'bold', size: 9.5 },
          textStrokeColor: 'rgba(0, 0, 0, 0.65)',
          textStrokeWidth: 2,
          formatter: (v, ctx) => {
            const dataIndex = ctx.dataIndex;
            const ds0 = Number(ctx.chart.data.datasets[0].data[dataIndex] || 0);
            const ds1 = Number(ctx.chart.data.datasets[1].data[dataIndex] || 0);
            const total = ds0 + ds1;
            if (total === 0) return '';
            const currentVal = Number(ctx.dataset.data[dataIndex] || 0);
            if (isPctMode) {
              const pctVal = Math.round(currentVal);
              if (pctVal < 9) return '';
              return `${pctVal}%`;
            } else {
              const pctOfBar = total > 0 ? (currentVal / total) * 100 : 0;
              if (pctOfBar < 9) return '';
              return Math.round(currentVal).toLocaleString('es-CO');
            }
          }
        }
      }
    }
  });
}

var chartAvanceAuditoriasMesesInst = null;
function renderChartAvanceAuditoriasMeses(mesesData) {
  if (mesesData) lastAvanceMesesData = mesesData;
  else mesesData = lastAvanceMesesData;

  const canvas = document.getElementById("chartAvanceAuditoriasMeses");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (chartAvanceAuditoriasMesesInst) chartAvanceAuditoriasMesesInst.destroy();

  if (!mesesData || mesesData.length === 0) return;

  const labels = mesesData.map(m => m["Nombre del mes"]);
  const gestionadas = mesesData.map(m => m.gestionadas || 0);
  const sinAuditar = mesesData.map(m => m.sin_auditar !== undefined ? m.sin_auditar : Math.max(0, (m.pendientes || m.total || 0) - (m.gestionadas || 0)));

  const isPctMode = (avanceMesesMode === 'pct');

  let datasetSinAuditarData = [];
  let datasetAuditadasData = [];

  for (let i = 0; i < mesesData.length; i++) {
    const s = sinAuditar[i] || 0;
    const a = gestionadas[i] || 0;
    const tot = s + a;
    if (isPctMode) {
      const pSin = tot > 0 ? (s / tot) * 100 : 0;
      const pAud = tot > 0 ? (a / tot) * 100 : 0;
      datasetSinAuditarData.push(pSin);
      datasetAuditadasData.push(pAud);
    } else {
      datasetSinAuditarData.push(s);
      datasetAuditadasData.push(a);
    }
  }

  chartAvanceAuditoriasMesesInst = new Chart(ctx, {
    type: "bar",
    plugins: getChartPlugins(),
    data: {
      labels: labels,
      datasets: [
        {
          label: "Auditadas",
          data: datasetAuditadasData,
          backgroundColor: "#10b981",
          borderRadius: 4,
          stack: "stack1",
          barPercentage: 0.72,
          categoryPercentage: 0.82,
          maxBarThickness: 54
        },
        {
          label: "Sin Auditar",
          data: datasetSinAuditarData,
          backgroundColor: "#f59e0b",
          borderRadius: 4,
          stack: "stack1",
          barPercentage: 0.72,
          categoryPercentage: 0.82,
          maxBarThickness: 54
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: {
        padding: { top: 10, right: 25, bottom: 14, left: 10 }
      },
      onClick: (e, activeElements) => {
        if (activeElements.length > 0) {
          const index = activeElements[0].index;
          const clickedMes = labels[index];
          toggleFilter("mes", clickedMes);
        }
      },
      scales: {
        x: {
          stacked: true,
          ticks: {
            color: currentTheme === 'dark' ? '#94a3b8' : '#1e293b',
            font: { size: 10.5, weight: '600' }
          },
          grid: { display: false }
        },
        y: {
          stacked: true,
          max: isPctMode ? 100 : undefined,
          ticks: {
            color: currentTheme === 'dark' ? '#94a3b8' : '#64748b',
            callback: function(val) {
              return isPctMode ? `${val}%` : val.toLocaleString('es-CO');
            }
          },
          grid: {
            color: currentTheme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)'
          }
        }
      },
      plugins: {
        legend: {
          display: false
        },
        tooltip: {
          callbacks: {
            label: function(item) {
              const idx = item.dataIndex;
              const s = sinAuditar[idx] || 0;
              const a = gestionadas[idx] || 0;
              const tot = s + a;
              const isAud = (item.dataset.label === "Auditadas");
              const countVal = isAud ? a : s;
              const pctVal = tot > 0 ? ((countVal / tot) * 100).toFixed(1) : "0.0";
              return ` ${item.dataset.label}: ${countVal.toLocaleString('es-CO')} (${pctVal}%)`;
            },
            afterBody: function(tooltipItems) {
              const idx = tooltipItems[0].dataIndex;
              const g = gestionadas[idx] || 0;
              const s = sinAuditar[idx] || 0;
              const tot = g + s;
              const pct = tot > 0 ? ((g / tot) * 100).toFixed(1) : "0.0";
              return [
                ` Total cohort presentado: ${tot.toLocaleString('es-CO')}`,
                ` % Avance de auditoría: ${pct}%`
              ];
            }
          }
        },
        datalabels: {
          display: true,
          anchor: 'center',
          align: 'center',
          clip: false,
          color: '#ffffff',
          font: { weight: 'bold', size: 9.5 },
          textStrokeColor: 'rgba(0, 0, 0, 0.65)',
          textStrokeWidth: 2.5,
          formatter: (v, ctx) => {
            const dataIndex = ctx.dataIndex;
            const ds0 = Number(ctx.chart.data.datasets[0].data[dataIndex] || 0);
            const ds1 = Number(ctx.chart.data.datasets[1].data[dataIndex] || 0);
            const total = ds0 + ds1;
            if (total === 0) return '';
            const currentVal = Number(ctx.dataset.data[dataIndex] || 0);
            if (isPctMode) {
              const pctVal = Math.round(currentVal);
              if (pctVal < 8) return '';
              return `${pctVal}%`;
            } else {
              const pctOfBar = total > 0 ? (currentVal / total) * 100 : 0;
              if (pctOfBar < 8) return '';
              return Math.round(currentVal).toLocaleString('es-CO');
            }
          }
        }
      }
    }
  });
}

// =========================================================================
// SNIPPETS DE OBSERVACIÓN RÁPIDA
// =========================================================================

function appendObservationSnippet(snippetText) {
  const obsInput = document.getElementById("modalObservacion");
  if (!obsInput) return;
  const cur = obsInput.value.trim();
  if (!cur) {
    obsInput.value = snippetText;
  } else if (!cur.includes(snippetText)) {
    obsInput.value = `${cur}. ${snippetText}`;
  }
  obsInput.focus();
}

// =========================================================================
// REPORTE DE PRODUCTIVIDAD DE AUDITORES
// =========================================================================

let currentProductivityData = [];

// =========================================================================
// PARSEO Y FORMATEO ESTANDARIZADO DE FECHAS (dd/mm/aaaa hh:mm a.m./p.m.)
// =========================================================================

function parseDateFlexible(s) {
  if (!s) return null;
  if (s instanceof Date) return isNaN(s.getTime()) ? null : s;
  if (typeof s !== 'string') return null;
  s = s.trim();

  // 1. Formato JS Date.toString() e.g. "Wed Sep 16 2026 12:38:55 GMT-0500..."
  const MONTHS_MAP = {
    jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
    jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11
  };
  const mJs = s.match(/^[A-Za-z]{3}\s+([A-Za-z]{3})\s+(\d{1,2})\s+(\d{4})\s+(\d{1,2}):(\d{2}):(\d{2})/);
  if (mJs) {
    const mon = MONTHS_MAP[mJs[1].toLowerCase()] ?? 0;
    return new Date(parseInt(mJs[3], 10), mon, parseInt(mJs[2], 10), parseInt(mJs[4], 10), parseInt(mJs[5], 10), parseInt(mJs[6], 10));
  }

  // 2. Formato en español/local e.g. "19/10/2026, 3:46:54 p. m." o "2/9/2026 14:10:18"
  const mEs = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?|am|pm)?)?/i);
  if (mEs) {
    let day = parseInt(mEs[1], 10);
    let mon = parseInt(mEs[2], 10) - 1;
    let yr = parseInt(mEs[3], 10);
    let hr = mEs[4] ? parseInt(mEs[4], 10) : 0;
    let min = mEs[5] ? parseInt(mEs[5], 10) : 0;
    let sec = mEs[6] ? parseInt(mEs[6], 10) : 0;
    const ampm = mEs[7];
    if (ampm) {
      const cleanAmpm = ampm.toLowerCase().replace(/[\s\.]/g, '');
      if (cleanAmpm === 'pm' && hr < 12) hr += 12;
      else if (cleanAmpm === 'am' && hr === 12) hr = 0;
    }
    return new Date(yr, mon, day, hr, min, sec);
  }

  // 3. Fallback ISO o estándar
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function formatLocalDateTime(val) {
  if (!val) return "N/A";
  const d = parseDateFlexible(val);
  if (!d || isNaN(d.getTime())) return String(val);

  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();

  let hours = d.getHours();
  const ampm = hours >= 12 ? 'p.m.' : 'a.m.';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  const hoursStr = String(hours).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');

  return `${day}/${month}/${year} ${hoursStr}:${minutes} ${ampm}`;
}

// =========================================================================
// MODAL DE MARCO LEGAL Y GUÍA DE FUNCIONES (v1.02.003)
// =========================================================================

function openLegalHelpModal(tabKey = 'legal') {
  const modal = document.getElementById("productivityModal");
  if (modal) {
    modal.classList.add("open");
    setLegalModalTab(tabKey);
  }
}

function closeLegalHelpModal() {
  const modal = document.getElementById("productivityModal");
  if (modal) {
    modal.classList.remove("open");
  }
}

function setLegalModalTab(tabKey) {
  const tabLegal = document.getElementById("tabBtnLegal");
  const tabFunc = document.getElementById("tabBtnFunciones");
  const paneLegal = document.getElementById("paneLegalContent");
  const paneFunc = document.getElementById("paneFuncionesContent");

  if (tabKey === 'funciones') {
    if (tabLegal) tabLegal.classList.remove("active");
    if (tabFunc) tabFunc.classList.add("active");
    if (paneLegal) paneLegal.style.display = "none";
    if (paneFunc) paneFunc.style.display = "block";
  } else {
    if (tabLegal) tabLegal.classList.add("active");
    if (tabFunc) tabFunc.classList.remove("active");
    if (paneLegal) paneLegal.style.display = "block";
    if (paneFunc) paneFunc.style.display = "none";
  }
}

// Aliases para compatibilidad hacia atrás
function openProductivityModal() {
  openLegalHelpModal('legal');
}

function closeProductivityModal() {
  closeLegalHelpModal();
}

// =========================================================================
// MÓDULO DASHBOARD DE GESTIÓN Y ANÁLISIS GRÁFICO
// =========================================================================

// =========================================================================
// MÓDULO DASHBOARD EJECUTIVO DE GESTIÓN Y ANÁLISIS DE DATOS (PÁGINA INTEGRADA)
// =========================================================================

var currentMainView = "seguimiento";
var currentSedesMesesTab = "sedes";
var chartAuditoresGestionesInst = null;
var chartEstadosAuditoriaInst = null;
var chartInconsistenciasProgInst = null;
var chartDemoraMedicosInst = null;
var chartDemoraSedesInst = null;
var chartDemoraMesesInst = null;

var demoraMedicosMode = "volumen"; // "volumen" o "pct"
var demoraSedesMode = "volumen"; // "volumen" o "pct"
var demoraMesesMode = "comparativa"; // "comparativa" o "pct"

function switchMainView(viewName) {
  currentMainView = viewName;
  const viewSeg = document.getElementById("viewSeguimientoTablas");
  const viewDash = document.getElementById("viewDashboardAnalytics");
  const viewAud = document.getElementById("viewHistoriasAuditadas");
  const btnSeg = document.getElementById("btnViewSeguimiento");
  const btnDash = document.getElementById("btnViewDashboard") || document.getElementById("btnOpenDashboard");
  const btnAud = document.getElementById("btnViewAuditadas");

  // Ocultar todas las vistas y desactivar botones
  [viewSeg, viewDash, viewAud].forEach(v => {
    if (v) {
      v.style.display = "none";
      v.classList.remove("active-view");
    }
  });
  [btnSeg, btnDash, btnAud].forEach(b => {
    if (b) b.classList.remove("active");
  });

  if (viewName === "dashboard") {
    if (viewDash) {
      viewDash.style.display = "flex";
      viewDash.classList.add("active-view");
    }
    if (btnDash) btnDash.classList.add("active");

    const data = applyClientFiltersToData(rawDashboardData, currentFilters);
    updateDashboardAnalyticsView(data);
    _dashboardNeedsUpdate = false;

    const savedTab = localStorage.getItem('agendaweb_dash_tab') || 'general';
    switchDashboardTab(savedTab);

    setTimeout(() => {
      resizeActiveDashboardCharts();
    }, 100);
  } else if (viewName === "auditadas") {
    if (viewAud) {
      viewAud.style.display = "flex";
      viewAud.classList.add("active-view");
    }
    if (btnAud) btnAud.classList.add("active");
    renderAuditadasModule();
  } else {
    if (viewSeg) {
      viewSeg.style.display = "flex";
      viewSeg.classList.add("active-view");
    }
    if (btnSeg) btnSeg.classList.add("active");
  }
}

function openDashboardModal() {
  switchMainView("dashboard");
}

function closeDashboardModal() {
  switchMainView("seguimiento");
}

function switchSedesMesesTab(tab) {
  currentSedesMesesTab = tab;
  const wrapSedes = document.getElementById("wrapperChartSedes");
  const wrapMeses = document.getElementById("wrapperChartMeses");
  const btnSedes = document.getElementById("btnTabSedesChart");
  const btnMeses = document.getElementById("btnTabMesesChart");
  const title = document.getElementById("chartSedesTitle");

  if (tab === "meses") {
    if (wrapSedes) wrapSedes.style.display = "none";
    if (wrapMeses) wrapMeses.style.display = "block";
    if (btnSedes) btnSedes.classList.remove("active");
    if (btnMeses) btnMeses.classList.add("active");
    if (title) title.innerHTML = '<i class="fa-solid fa-calendar-days"></i> PENDIENTES ATENCIÓN POR MES';
    if (chartMesesInst) {
      chartMesesInst.resize();
      chartMesesInst.update();
    }
  } else {
    if (wrapMeses) wrapMeses.style.display = "none";
    if (wrapSedes) wrapSedes.style.display = "block";
    if (btnMeses) btnMeses.classList.remove("active");
    if (btnSedes) btnSedes.classList.add("active");
    if (title) title.innerHTML = '<i class="fa-solid fa-hospital"></i> SEDES CON MAYOR NÚMERO DE PENDIENTES';
    if (chartSedesPctInst) {
      chartSedesPctInst.resize();
      chartSedesPctInst.update();
    }
  }
}

function getFilteredFeedbackList(dateMode = "gestion") {
  const allFb = Object.values(localFeedbackStore || {});
  if (!allFb.length) return [];

  // Helper de búsqueda rápida de datos de cita en rawDashboardData
  const apptLookup = getOrBuildApptLookup(rawDashboardData);

  // Pre-procesar conjuntos de filtros activos
  const sedeFilterList = (Array.isArray(currentFilters.sede) ? currentFilters.sede : (currentFilters.sede ? [currentFilters.sede] : []))
    .map(s => removeAccents(normalizeSedeName(s)))
    .filter(s => s && s !== "todas" && s !== "todos");

  const progFilterList = (Array.isArray(currentFilters.programa) ? currentFilters.programa : (currentFilters.programa ? [currentFilters.programa] : []))
    .map(p => removeAccents(p))
    .filter(p => p && p !== "todas" && p !== "todos");

  const profFilterList = (Array.isArray(currentFilters.profesional) ? currentFilters.profesional : (currentFilters.profesional ? [currentFilters.profesional] : []))
    .map(p => removeAccents(String(p).trim()))
    .filter(p => p && p !== "todas" && p !== "todos");

  const estadoPhcFilterList = (Array.isArray(currentFilters.estado_phc) ? currentFilters.estado_phc : (currentFilters.estado_phc ? [currentFilters.estado_phc] : []))
    .map(e => removeAccents(String(e).trim()))
    .filter(e => e && e !== "todas" && e !== "todos");

  const anoFilterList = (Array.isArray(currentFilters.ano) ? currentFilters.ano : (currentFilters.ano ? [currentFilters.ano] : []))
    .map(a => String(a).trim())
    .filter(a => a && a.toLowerCase() !== "todos");

  const mesFilterList = (Array.isArray(currentFilters.mes) ? currentFilters.mes : (currentFilters.mes ? [currentFilters.mes] : []))
    .map(m => removeAccents(String(m).trim().toLowerCase()))
    .filter(m => m && m !== "todas" && m !== "todos");

  const diaFilterList = (Array.isArray(currentFilters.dia) ? currentFilters.dia : (currentFilters.dia ? [currentFilters.dia] : []))
    .map(d => parseInt(d, 10))
    .filter(d => !isNaN(d));

  const quinFilterList = (Array.isArray(currentFilters.quincena) ? currentFilters.quincena : (currentFilters.quincena ? [currentFilters.quincena] : []))
    .map(q => removeAccents(String(q).trim().toLowerCase()))
    .filter(q => q && q !== "todas" && q !== "todos");

  // Filtros rápidos
  const activeQFilters = (typeof currentQuickFilters !== 'undefined' && currentQuickFilters.size > 0)
    ? currentQuickFilters
    : (currentQuickFilter && currentQuickFilter !== 'all' ? new Set(currentQuickFilter.split(',').filter(Boolean)) : new Set());

  return allFb.filter(fb => {
    if (!fb || !fb.id_cita) return false;
    const cid = String(fb.id_cita);
    const aud = String(fb.auditor || "").trim();
    const estVal = String(fb.estado || "").trim();
    const phcVal = String(fb.estado_phc || "").trim();
    if (!estVal && !phcVal) return false;
    if (cid.startsWith("test_") || cid.startsWith("TEST_") || aud === "Test Runner" || aud.toLowerCase().includes("prueba")) {
      return false;
    }

    const appt = apptLookup[cid] || (fb.orden_phc && apptLookup[String(fb.orden_phc)]) || null;

    // Resolver campos completos de la cita
    const progRaw = fb.programa || (appt ? appt.programa : "");
    const progSanitized = typeof sanitizeProgramaName === "function" ? sanitizeProgramaName(progRaw) : progRaw;
    const progNorm = removeAccents(progSanitized);
    const isEsp = isProgramaEspecialistas(progSanitized);

    const cargoRaw = fb.cargo || (appt ? appt.cargo : "");
    const cupRaw = fb.servicio || fb.cup || (appt ? (appt.servicio || appt.cup) : "");
    const sedeRaw = isEsp ? "Especialistas" : (fb.sede || (appt ? appt.sede : ""));
    const sedeNorm = removeAccents(normalizeSedeName(sedeRaw));

    // Exclusión de programas y especialistas retirados de todos los reportes analíticos
    if (isEspecialistaRetirado(cargoRaw, progSanitized, cupRaw, sedeRaw)) return false;
    if (sedeNorm === "especialistas" || isEsp) return false;

    const profRaw = fb.nombre_profesional || (appt ? appt.profesional : "");
    const profNorm = removeAccents(profRaw);
    const docRaw = String(fb.id_profesional || (appt ? (appt.cedula_profesional || appt.id_profesional) : "")).trim();

    const phcRaw = fb.estado_phc || (appt ? appt.estado_phc : "") || fb.estado || "Confirmada";
    const phcNorm = removeAccents(phcRaw);

    // 1. Filtro Sede
    if (sedeFilterList.length > 0) {
      const matchSede = sedeFilterList.some(s => {
        if (s === "especialistas") return isEsp || sedeNorm === "especialistas";
        return s === sedeNorm;
      });
      if (!matchSede) return false;
    }

    // 2. Filtro Programa
    if (progFilterList.length > 0) {
      const matchProg = progFilterList.some(p => p === progNorm || progNorm.includes(p) || p.includes(progNorm));
      if (!matchProg) return false;
    }

    // 3. Filtro Profesional (Nombre o Cédula)
    if (profFilterList.length > 0) {
      const matchProf = profFilterList.some(p => p === profNorm || profNorm.includes(p) || (docRaw && docRaw === p));
      if (!matchProf) return false;
    }

    // 4. Filtro Estado PHC
    if (estadoPhcFilterList.length > 0) {
      const matchEst = estadoPhcFilterList.some(e => phcNorm.includes(e));
      if (!matchEst) return false;
    }

    // 5. Filtros de Fecha según modo:
    // - dateMode === "cita": fecha de la consulta médica (fecha_cita)
    // - dateMode === "gestion": fecha de realización de la gestión de auditoría (fecha_gestion)
    const rawDateTarget = (dateMode === "cita")
      ? (fb.fecha_cita || (appt ? (appt.fecha || appt.fecha_cita) : "") || fb.fecha_gestion || "")
      : (fb.fecha_gestion || fb.fecha_cita || (appt ? (appt.fecha || appt.fecha_cita) : "") || "");
    const fgRaw = String(rawDateTarget).trim().split(/[,\sT]+/)[0];
    const isoDate = parseIsoDate ? parseIsoDate(fgRaw) : fgRaw;
    const hasExplicitMes = !userHasCustomDateFilter && mesFilterList.length > 0;

    if (!hasExplicitMes) {
      if (currentFilters.dateFrom && isoDate && isoDate < currentFilters.dateFrom) return false;
      if (currentFilters.dateTo && isoDate && isoDate > currentFilters.dateTo) return false;
    }

    if (anoFilterList.length > 0 || mesFilterList.length > 0 || diaFilterList.length > 0 || quinFilterList.length > 0) {
      const dp = parseDateParts(fgRaw);
      if (dp) {
        if (anoFilterList.length > 0 && !anoFilterList.includes(String(dp.ano))) return false;
        if (mesFilterList.length > 0) {
          const mNorm = removeAccents(String(dp.mesName || "").toLowerCase());
          if (!mesFilterList.includes(mNorm)) return false;
        }
        if (diaFilterList.length > 0 && !diaFilterList.includes(dp.dia)) return false;
        if (quinFilterList.length > 0) {
          const is1Q = dp.dia <= 15;
          const match1Q = quinFilterList.some(q => q.includes("1ra") || q.includes("primera")) && is1Q;
          const match2Q = quinFilterList.some(q => q.includes("2da") || q.includes("segunda")) && !is1Q;
          if (!match1Q && !match2Q) return false;
        }
      } else {
        return false;
      }
    }

    // 6. Quick Filters
    if (activeQFilters.size > 0) {
      if (activeQFilters.has("sin_auditar") && !activeQFilters.has("auditadas")) return false; // ya está auditada
      if (activeQFilters.has("en_progreso")) {
        const estProg = ((fb.estado || "") + " " + phcRaw).toLowerCase();
        if (!estProg.includes("progreso")) return false;
      }
      if (activeQFilters.has("especialistas") && !activeQFilters.has("medicos_generales") && !isEsp) return false;
      if (activeQFilters.has("medicos_generales") && !activeQFilters.has("especialistas") && isEsp) return false;
    }

    return true;
  });
}

function updateDashboardAnalyticsView(data) {
  if (!data) return;
  const detalle = data.detalle_pendientes || [];

  // Reglas de negocio de fechas en Dashboard de Análisis:
  // - Por fecha de gestión (fecha_gestion): GESTIÓN POR AUDITOR y tarjeta Auditorías realizadas
  // - Por fecha de consulta (fecha_cita): RESULTADOS AUDITORÍA, tarjeta Historias Auditadas,
  //   Avance de auditoría, Cerradas al auditar, Sedes impactadas, Inconsistencias y Errores en programas.
  const filteredFbByGestion = getFilteredFeedbackList("gestion");
  const filteredFbByCita = getFilteredFeedbackList("cita");

  const totalAuditoriasGestion = filteredFbByGestion.length;
  const totalHistoriasAuditadasCita = filteredFbByCita.length;

  // 1. Tarjetas Ejecutivas PowerBI (Sección Dashboard de Análisis)
  const elTot = document.getElementById("dashExecKpiTotal");
  const elAvance = document.getElementById("dashExecKpiAvance");
  const elBadgeAvance = document.getElementById("dashExecKpiBadgeAvance");
  const elProgress = document.getElementById("dashExecProgressBar");
  const elAuditoresCount = document.getElementById("dashExecKpiAuditoresCount");
  const elAuditadas = (elAuditoresCount && elAuditoresCount.closest('.exec-kpi-data') ? elAuditoresCount.closest('.exec-kpi-data').querySelector('.exec-kpi-num') : null) || document.getElementById("dashExecKpiAuditadas");
  const elCerradas = document.getElementById("dashExecKpiCerradas");
  const elBadgeCerradas = document.getElementById("dashExecKpiBadgeCerradas");
  const elSubCerradas = document.getElementById("dashExecKpiSubCerradas");
  const elSedes = document.getElementById("dashExecKpiSedes");
  const elIncons = document.getElementById("dashExecKpiInconsistencias");
  const elInd = document.getElementById("dashFilterIndicator");

  // TARJETA 1: TOTAL PENDIENTES (muestra el número de pendientes ACTIVOS)
  const totalPendientesActivos = detalle.length;
  if (elTot) elTot.textContent = Number(totalPendientesActivos).toLocaleString("es-CO");

  // TARJETA 2: % AVANCE DE AUDITORÍA (auditorías realizadas vs TOTAL de reportes pendientes reportados en SQL)
  const avanceSedesList = data.avance_auditorias_sedes || [];
  let totalAudCohort = avanceSedesList.reduce((acc, s) => acc + Number(s.gestionadas || 0), 0);
  if (totalAudCohort === 0 && totalHistoriasAuditadasCita > 0) {
    totalAudCohort = totalHistoriasAuditadasCita;
  }
  const totalSinAudCohort = data.kpis && data.kpis.sin_auditar !== undefined
    ? Number(data.kpis.sin_auditar)
    : detalle.filter(it => !isConfirmedPendingAudit(it)).length;
  const totalReportadosSql = totalAudCohort + totalSinAudCohort;
  const pctAvance = totalReportadosSql > 0 ? ((totalAudCohort / totalReportadosSql) * 100).toFixed(1) : "0.0";

  if (elAvance) elAvance.textContent = `${pctAvance}%`;
  if (elBadgeAvance) elBadgeAvance.textContent = `${totalAudCohort.toLocaleString("es-CO")} / ${totalReportadosSql.toLocaleString("es-CO")}`;
  if (elProgress) elProgress.style.width = `${Math.min(100, Math.max(0, parseFloat(pctAvance)))}%`;

  // TARJETA 3: AUDITORÍAS REALIZADAS (en el período seleccionado teniendo en cuenta la fecha de la gestión)
  if (elAuditadas) elAuditadas.textContent = Number(totalAuditoriasGestion).toLocaleString("es-CO");
  const auditoresSet = new Set(filteredFbByGestion.map(f => f.auditor ? toNomPropio(f.auditor) : "").filter(Boolean));
  if (elAuditoresCount) {
    elAuditoresCount.textContent = `${auditoresSet.size} auditor(es) activo(s) (fecha gestión)`;
  }

  // TARJETA 4: CERRADAS AL AUDITAR (reportados como pendientes en AgendaWeb pero ya cerrados al momento de la auditoría)
  const cerradasAlAuditarList = filteredFbByCita.filter(fb => {
    const est = removeAccents(fb.estado || "");
    const nota = removeAccents(fb.nota_aclaratoria || "");
    const stPhc = removeAccents(fb.estado_phc || "");
    return est.includes("ya cerrada") || nota.includes("ya cerrada") || (stPhc === "finalizada" && est.includes("cerrada"));
  });
  const countCerradas = cerradasAlAuditarList.length;
  const pctCerradas = totalHistoriasAuditadasCita > 0 ? ((countCerradas / totalHistoriasAuditadasCita) * 100).toFixed(1) : "0.0";

  if (elCerradas) elCerradas.textContent = Number(countCerradas).toLocaleString("es-CO");
  if (elBadgeCerradas) elBadgeCerradas.textContent = `${pctCerradas}%`;
  if (elSubCerradas) elSubCerradas.textContent = `Reportadas pendientes pero ya cerradas`;

  // TARJETA 5: SEDES IMPACTADAS (Cantidad de sedes auditadas)
  if (elSedes) {
    const sedesAuditadasSet = new Set();
    filteredFbByCita.forEach(fb => {
      const progRaw = fb.programa || "";
      const isEsp = isProgramaEspecialistas(progRaw);
      const sRaw = isEsp ? "Especialistas" : (fb.sede || "");
      const sNorm = normalizeSedeName(sRaw);
      if (sNorm && sNorm !== "Desconocida") {
        sedesAuditadasSet.add(sNorm);
      }
    });
    if (sedesAuditadasSet.size === 0 && avanceSedesList.length > 0) {
      avanceSedesList.forEach(s => {
        if ((s.gestionadas || 0) > 0 && s["NOMBRE IPS"]) {
          sedesAuditadasSet.add(s["NOMBRE IPS"]);
        }
      });
    }
    elSedes.textContent = Number(sedesAuditadasSet.size).toLocaleString("es-CO");
    const elSubSedes = document.getElementById("dashExecKpiSubSedes") || (elSedes.closest('.exec-kpi-data') ? elSedes.closest('.exec-kpi-data').querySelector('.exec-kpi-sub') : null);
    if (elSubSedes) elSubSedes.textContent = `Sedes auditadas en el período`;
  }

  // TARJETA 6: INCONSISTENCIAS (Resumen de errores encontrados)
  const inconsList = getInconsistenciasByPrograma(detalle, filteredFbByCita);
  const totalInconsistencias = inconsList.reduce((acc, p) => acc + p.errores, 0);
  if (elIncons) elIncons.textContent = Number(totalInconsistencias).toLocaleString("es-CO");
  const elInconsSub = document.getElementById("dashExecKpiSubInconsistencias") || (elIncons && elIncons.closest('.exec-kpi-data') ? elIncons.closest('.exec-kpi-data').querySelector('.exec-kpi-sub') : null);
  const pctInconsSql = totalReportadosSql > 0 ? ((totalInconsistencias / totalReportadosSql) * 100).toFixed(1) : "0.0";
  if (elInconsSub) elInconsSub.textContent = `${pctInconsSql}% de pendientes SQL`;

  // TARJETA 7: HISTORIAS AUDITADAS (teniendo en cuenta la fecha de la consulta)
  const cardHistoriasAuditadas = document.getElementById("cardKpiAuditadas");
  const elHistoriasAuditadasNum = (cardHistoriasAuditadas ? cardHistoriasAuditadas.querySelector(".exec-kpi-num") : null) || document.getElementById("dashExecKpiHistoriasAuditadas");
  if (elHistoriasAuditadasNum) {
    elHistoriasAuditadasNum.textContent = Number(totalHistoriasAuditadasCita).toLocaleString("es-CO");
  }
  const elAuditSub = document.getElementById("dashExecKpiSubAuditadas") || (cardHistoriasAuditadas ? cardHistoriasAuditadas.querySelector('.exec-kpi-sub') : null);
  if (elAuditSub) {
    elAuditSub.textContent = `${pctAvance}% avance SQL (fecha consulta)`;
  }

  // Indicador de filtros activos
  if (elInd) {
    const activeFilters = [];
    if (currentFilters.sede && currentFilters.sede.length > 0) activeFilters.push(`Sede: ${currentFilters.sede.slice(0, 2).join(", ")}${currentFilters.sede.length > 2 ? ` (+${currentFilters.sede.length - 2})` : ''}`);
    if (currentFilters.programa && currentFilters.programa.length > 0) activeFilters.push(`Programa: ${currentFilters.programa.slice(0, 2).join(", ")}${currentFilters.programa.length > 2 ? ` (+${currentFilters.programa.length - 2})` : ''}`);
    if (currentFilters.profesional && currentFilters.profesional.length > 0) activeFilters.push(`Médico: ${currentFilters.profesional.slice(0, 1).join(", ")}${currentFilters.profesional.length > 1 ? ` (+${currentFilters.profesional.length - 1})` : ''}`);
    if (currentFilters.fechas && (currentFilters.fechas.desde || currentFilters.fechas.hasta)) activeFilters.push(`Fechas: ${currentFilters.fechas.desde || ''} a ${currentFilters.fechas.hasta || ''}`);
    if (currentFilters.estado_phc && currentFilters.estado_phc.length > 0) activeFilters.push(`Estado: ${currentFilters.estado_phc.join(", ")}`);

    if (activeFilters.length > 0) {
      elInd.innerHTML = `<i class="fa-solid fa-filter"></i> Filtros activos: <strong>${escapeHtml(activeFilters.join(" | "))}</strong> (${detalle.length.toLocaleString("es-CO")} pendientes activos | ${totalHistoriasAuditadasCita.toLocaleString("es-CO")} historias auditadas)`;
    } else {
      elInd.innerHTML = `<i class="fa-solid fa-layer-group"></i> Mostrando datos del período seleccionado (${detalle.length.toLocaleString("es-CO")} pendientes activos | ${totalHistoriasAuditadasCita.toLocaleString("es-CO")} historias auditadas)`;
    }
  }

  // Renderizar gráficos especializados de auditorías, programas e inconsistencias
  renderChartAuditoresGestiones(filteredFbByGestion);
  renderChartEstadosAuditoria(filteredFbByCita, detalle);
  renderChartCierreForzado(data, totalReportadosSql);
  renderChartProgramas(data.programas_chart);
  renderChartInconsistenciasProgramas(detalle, filteredFbByCita, inconsList);
  renderTblInconsistenciasProgramas(detalle, filteredFbByCita, inconsList);
  renderChartAvanceAuditoriasMeses(data.avance_auditorias_meses || data.meses_chart);
  renderChartAvanceAuditoriasSedes(data.avance_auditorias_sedes || data.sedes_chart || data.sedes_summary);
  renderChartResolutividadPostAuditoria(filteredFbByCita);

  // Renderizar gráficos especializados de histórico de registros en progreso (médicos, sedes, meses)
  renderChartDemoraMedicos(data.demora_medicos, demoraMedicosMode);
  renderChartDemoraSedes(data.demora_sedes, demoraSedesMode);
  renderChartDemoraMeses(data.demora_meses, demoraMesesMode);

  // Actualizar badges informativos de histórico de registros en progreso
  const elBadgeMed = document.getElementById("badgeDemoraMedicos");
  if (elBadgeMed && data.demora_medicos) {
    const totalMedsConDemora = data.demora_medicos.filter(m => m.pendientes > 0).length;
    elBadgeMed.textContent = `${totalMedsConDemora.toLocaleString("es-CO")} Médicos`;
  }
  const elBadgeSed = document.getElementById("badgeDemoraSedes");
  if (elBadgeSed && data.demora_sedes) {
    const totalSedesConDemora = data.demora_sedes.filter(s => s.pendientes > 0).length;
    elBadgeSed.textContent = `${totalSedesConDemora.toLocaleString("es-CO")} Sedes con Pendientes`;
  }
  const elBadgeMes = document.getElementById("badgeDemoraMeses");
  if (elBadgeMes && data.demora_totales) {
    const totProg = Number(data.demora_totales.total_pendientes || 0);
    const pctProg = Number(data.demora_totales.pct_demora || 0);
    elBadgeMes.textContent = `${totProg.toLocaleString("es-CO")} En Progreso (${pctProg}%)`;
  }

  const elResCerr = document.getElementById("badgeResumenCerradasPHC");
  if (elResCerr) elResCerr.textContent = `${Number(countCerradas).toLocaleString("es-CO")} cerradas (${pctCerradas}%)`;
  const elBadgeMedCount = document.getElementById("badgeDemoraMedicosCount");
  if (elBadgeMedCount) {
    elBadgeMedCount.style.display = "none";
  }
}

function updateDashboardModalKPIs() {
  const data = applyClientFiltersToData(rawDashboardData, currentFilters);
  updateDashboardAnalyticsView(data);
}

// =========================================================================
// GESTIÓN DE PESTAÑAS DEL DASHBOARD (TABBED ANALYTICS)
// =========================================================================
var currentDashboardTab = 'general';

function switchDashboardTab(tabName) {
  if (!tabName) tabName = 'general';
  currentDashboardTab = tabName;

  document.querySelectorAll('.dash-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.dashTab === tabName);
  });

  // En 'Resumen General' se muestran TODOS los gráficos en sus filas para análisis globales;
  // en pestañas específicas se filtra la vista por categoría.
  const sections = document.querySelectorAll('.dash-analytics-section');
  sections.forEach(sec => {
    const secTags = (sec.dataset.dashSection || '').split(/\s+/);
    if (tabName === 'general') {
      sec.style.display = '';
      sec.style.gridTemplateColumns = '';
      sec.querySelectorAll('.dashboard-card').forEach(card => card.style.display = '');
    } else {
      const matchesSection = secTags.includes(tabName);
      if (!matchesSection) {
        sec.style.display = 'none';
      } else {
        sec.style.display = '';
        let visibleCount = 0;
        sec.querySelectorAll('.dashboard-card').forEach(card => {
          const cardTags = (card.dataset.dashCategory || sec.dataset.dashSection || '').split(/\s+/);
          const isVis = cardTags.includes(tabName);
          card.style.display = isVis ? '' : 'none';
          if (isVis) visibleCount++;
        });
        if (visibleCount === 1) {
          sec.style.gridTemplateColumns = '1fr';
        } else if (visibleCount === 2) {
          sec.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
        } else if (visibleCount === 3) {
          sec.style.gridTemplateColumns = 'repeat(3, minmax(0, 1fr))';
        } else {
          sec.style.gridTemplateColumns = '';
        }
      }
    }
  });

  // Compatibilidad con panes tradicionales
  document.querySelectorAll('.dash-tab-pane').forEach(pane => {
    pane.classList.toggle('active', tabName === 'general' || pane.dataset.dashPane === tabName);
  });

  try {
    localStorage.setItem('agendaweb_dash_tab', tabName);
  } catch (e) { }

  setTimeout(() => {
    resizeActiveDashboardCharts();
  }, 40);
}

function resizeActiveDashboardCharts() {
  const viewDash = document.getElementById("viewDashboardAnalytics");
  if (!viewDash || viewDash.style.display === "none" || !viewDash.classList.contains("active-view")) {
    return;
  }
  const chartInstances = [
    chartAuditoresGestionesInst,
    chartEstadosAuditoriaInst,
    chartInconsistenciasProgInst,
    chartDemoraMedicosInst,
    chartDemoraSedesInst,
    chartDemoraMesesInst,
    chartProgramasInst,
    chartSedesPctInst,
    chartMesesInst,
    chartAvanceAuditoriasSedesInst,
    chartAvanceAuditoriasMesesInst,
    chartResolutividadPostAuditoriaInst,
    chartCierreForzadoInst
  ];
  chartInstances.forEach(inst => {
    if (inst && typeof inst.resize === 'function') {
      try {
        if (inst.canvas && inst.canvas.offsetParent !== null) {
          inst.resize();
        }
      } catch (e) { }
    }
  });
}

var lastDemoraMedicosData = null;
var lastDemoraMedicosMode = 'volumen';
var searchMedicoDashQuery = '';

function filterDemoraMedicosChart(query) {
  searchMedicoDashQuery = (query || '').trim().toLowerCase();
  if (lastDemoraMedicosData) {
    let filtered = lastDemoraMedicosData;
    if (searchMedicoDashQuery) {
      filtered = lastDemoraMedicosData.filter(m => {
        const name = (m["NOMBRE PROFESIONAL"] || "").toLowerCase();
        const doc = String(m.identificacion || m.id_medico || m.cedula || m["IDENTIFICACION"] || "").toLowerCase();
        return name.includes(searchMedicoDashQuery) || doc.includes(searchMedicoDashQuery);
      });
    }
    const countBadge = document.getElementById("badgeDemoraMedicos") || document.getElementById("badgeDemoraMedicosCount");
    if (countBadge) {
      countBadge.textContent = searchMedicoDashQuery ? `${filtered.length} encontrados` : `${lastDemoraMedicosData.filter(m => m.pendientes > 0).length.toLocaleString("es-CO")} Médicos`;
    }
    renderChartDemoraMedicos(filtered, lastDemoraMedicosMode, true);
  }
}

function filterInconsistenciasTable(query) {
  const q = (query || '').trim().toLowerCase();
  const rows = document.querySelectorAll("#tbodyInconsistenciasProgramas tr");
  rows.forEach(tr => {
    const text = tr.textContent.toLowerCase();
    tr.style.display = (!q || text.includes(q)) ? "" : "none";
  });
}

// 1. GRÁFICO DE AUDITORÍAS REALIZADAS POR AUDITOR
function renderChartAuditoresGestiones(filteredFb) {
  const canvas = document.getElementById("chartAuditoresGestiones");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (chartAuditoresGestionesInst) chartAuditoresGestionesInst.destroy();
  const auditorCounts = {};
  (filteredFb || []).forEach(rec => {
    if (rec && rec.auditor && rec.auditor.trim()) {
      const aName = toNomPropio(rec.auditor.trim());
      auditorCounts[aName] = (auditorCounts[aName] || 0) + 1;
    }
  });

  const sortedAuditores = Object.entries(auditorCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  const badge = document.getElementById("badgeTotalAuditorias");
  const totalGest = Object.values(auditorCounts).reduce((a, b) => a + b, 0);
  if (badge) badge.textContent = `${totalGest.toLocaleString("es-CO")} Gestiones`;

  if (sortedAuditores.length === 0) {
    chartAuditoresGestionesInst = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Sin auditorías registradas'],
        datasets: [{ data: [0], backgroundColor: '#94a3b8' }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } }
      }
    });
    return;
  }

  const labels = sortedAuditores.map(a => a[0]);
  const dataVals = sortedAuditores.map(a => a[1]);


  if (chartAuditoresGestionesInst) chartAuditoresGestionesInst.destroy();
  chartAuditoresGestionesInst = new Chart(ctx, {
    type: 'bar',
    plugins: getChartPlugins(),
    data: {
      labels: labels,
      datasets: [{
        label: 'Auditorías Realizadas',
        data: dataVals,
        backgroundColor: '#0284c7',
        borderColor: '#0369a1',
        borderWidth: 1,
        borderRadius: 4,
        barThickness: 18
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { right: 55, top: 4, bottom: 12, left: 10 } },
      plugins: {
        legend: { display: false },
        datalabels: {
          display: true,
          anchor: 'end',
          align: 'end',
          clip: false,
          color: currentTheme === 'dark' ? '#f1f5f9' : '#0f172a',
          font: { weight: 'bold', size: 10.5 },
          formatter: (v) => (typeof v === 'number' ? v.toLocaleString('es-CO') : v)
        }
      },
      scales: {
        x: { grid: { display: false }, ticks: { display: false } },
        y: {
          grid: { display: false },
          ticks: {
            autoSkip: false,
            color: currentTheme === 'dark' ? '#cbd5e1' : '#1e293b',
            font: { size: 10, weight: '600' }
          }
        }
      }
    }
  });
}

// 2. GRÁFICO DE ANÁLISIS DE RESULTADOS DE AUDITORÍA (DONUT)
function renderChartEstadosAuditoria(filteredFb, detalle) {
  const canvas = document.getElementById("chartEstadosAuditoria");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (chartEstadosAuditoriaInst) chartEstadosAuditoriaInst.destroy();
  const counts = {
    "Historia ya cerrada en PHC": 0,
    "Paciente con inasistencia": 0,
    "Historia en progreso": 0,
    "Divergencia CUP / Profesional": 0,
    "Restricción registro PHC": 0,
    "Confirmada sin evidencia": 0,
    "Novedad Médica": 0,
    "Error de Dato / Informe": 0,
    "Paciente reagendado": 0,
    "Otros hallazgos": 0
  };

  (filteredFb || []).forEach(fb => {
    const est = (fb.estado || fb.nota_aclaratoria || "").toLowerCase();
    const stPhc = (fb.estado_phc || "").toLowerCase();

    if (est.includes("ya cerrada") || est.includes("cerrada en phc") || est.includes("cerrada en sistema")) {
      counts["Historia ya cerrada en PHC"]++;
    } else if (est.includes("inasistencia") || stPhc.includes("inasistencia")) {
      counts["Paciente con inasistencia"]++;
    } else if (est.includes("progreso") || stPhc.includes("progreso")) {
      counts["Historia en progreso"]++;
    } else if (est.includes("otro codigo") || est.includes("otro profesional") || est.includes("divergencia")) {
      counts["Divergencia CUP / Profesional"]++;
    } else if (est.includes("no se permite registrar")) {
      counts["Restricción registro PHC"]++;
    } else if (est.includes("sin evidencia")) {
      counts["Confirmada sin evidencia"]++;
    } else if (est.includes("novedad") || stPhc.includes("novedad")) {
      counts["Novedad Médica"]++;
    } else if (est.includes("error") || stPhc.includes("error")) {
      counts["Error de Dato / Informe"]++;
    } else if (est.includes("reagendad") || est.includes("reprogramad")) {
      counts["Paciente reagendado"]++;
    } else {
      counts["Otros hallazgos"]++;
    }
  });

  const activeCategories = Object.entries(counts)
    .filter(x => x[1] > 0)
    .sort((a, b) => b[1] - a[1]);

  const labels = activeCategories.map(x => x[0]);
  const dataVals = activeCategories.map(x => x[1]);

  const colorPaletteMap = {
    "Historia ya cerrada en PHC": "#0d9488",
    "Paciente con inasistencia": "#64748b",
    "Historia en progreso": "#f59e0b",
    "Divergencia CUP / Profesional": "#8b5cf6",
    "Restricción registro PHC": "#ea580c",
    "Confirmada sin evidencia": "#94a3b8",
    "Novedad Médica": "#0284c7",
    "Error de Dato / Informe": "#e11d48",
    "Paciente reagendado": "#06b6d4",
    "Otros hallazgos": "#a855f7"
  };
  const bgColors = labels.map(l => colorPaletteMap[l] || "#0078d4");

  const totalAudits = (filteredFb || []).length;
  const badge = document.getElementById("badgeEstadosAuditoria");
  if (badge) badge.textContent = `${totalAudits.toLocaleString("es-CO")} Casos Auditados`;

  if (activeCategories.length === 0) {
    chartEstadosAuditoriaInst = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Sin auditorías'],
        datasets: [{ data: [1], backgroundColor: ['#cbd5e1'] }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
    });
    return;
  }


  if (chartEstadosAuditoriaInst) chartEstadosAuditoriaInst.destroy();
  chartEstadosAuditoriaInst = new Chart(ctx, {
    type: 'doughnut',
    plugins: getChartPlugins(),
    data: {
      labels: labels,
      datasets: [{
        data: dataVals,
        backgroundColor: bgColors,
        borderWidth: 2,
        borderColor: currentTheme === 'dark' ? '#1e293b' : '#ffffff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '58%',
      layout: { padding: { left: 4, right: 6, top: 4, bottom: 10 } },
      plugins: {
        legend: {
          position: 'right',
          labels: {
            boxWidth: 10,
            font: { size: 9, weight: '500' },
            color: currentTheme === 'dark' ? '#cbd5e1' : '#334155',
            padding: 4
          }
        },
        datalabels: {
          display: true,
          color: '#ffffff',
          font: { weight: 'bold', size: 10 },
          formatter: (v) => {
            const pct = totalAudits > 0 ? ((v / totalAudits) * 100).toFixed(0) : 0;
            return pct >= 4 ? `${pct}%` : '';
          }
        },
        tooltip: {
          callbacks: {
            label: function (context) {
              const val = context.raw || 0;
              const pct = totalAudits > 0 ? ((val / totalAudits) * 100).toFixed(1) : 0;
              return ` ${context.label}: ${val.toLocaleString('es-CO')} (${pct}%)`;
            }
          }
        }
      }
    }
  });
}

// 3. ANÁLISIS DE ERRORES EN PROGRAMAS VS TOTAL DE PENDIENTES REPORTADOS EN SQL POR CADA PROGRAMA
function getInconsistenciasByPrograma(detalle, filteredFb) {
  const mapProg = {};

  // Lookup rápido O(1) reutilizando caché de citas
  const apptProgLookup = getOrBuildApptLookup(rawDashboardData);

  const ensureProg = (progName) => {
    let prog = progName ? String(progName).trim() : "Consulta Medicina General";
    if (typeof sanitizeProgramaName === "function") {
      prog = sanitizeProgramaName(prog);
    }
    if (!prog) prog = "Sin Programa";
    if (!mapProg[prog]) {
      mapProg[prog] = {
        programa: prog,
        errores: 0,
        totalAuditorias: 0,
        sinAuditar: 0,
        totalPendientesSQL: 0,
        pctError: 0,
        cupDiff: 0,
        novedadError: 0,
        total: 0
      };
    }
    return mapProg[prog];
  };

  // 1. Contar los pendientes sin auditar que vienen del detalle filtrado
  const auditedIdsInFb = new Set();
  (filteredFb || []).forEach(r => {
    if (r && r.id_cita) auditedIdsInFb.add(String(r.id_cita));
    if (r && r.orden_phc) auditedIdsInFb.add(String(r.orden_phc));
  });

  (detalle || []).forEach(item => {
    if (!item) return;
    if (isEspecialistaRetirado(item.cargo, item.programa, item.servicio || item.cup, item.sede)) return;
    if (isEpocExcludedPending(item)) return;
    if (isProgramaEspecialistas(item.programa) || String(item.sede).toLowerCase() === "especialistas") return;
    const cid = String(item.id_cita || "");
    const leg = item.id_cita_legacy ? String(item.id_cita_legacy) : "";
    const isAud = (cid && (localFeedbackStore[cid] || auditedIdsInFb.has(cid))) ||
                  (leg && (localFeedbackStore[leg] || auditedIdsInFb.has(leg))) ||
                  isConfirmedPendingAudit(item);
    if (!isAud) {
      const entry = ensureProg(item.programa);
      entry.sinAuditar++;
    }
  });

  // 2. Iterar sobre las auditorías filtradas (por fecha de cita) para sumar las auditadas y los errores de cada programa
  (filteredFb || []).forEach(r => {
    if (!r) return;
    const cid = String(r.id_cita || "");
    const appt = apptProgLookup[cid] || (r.orden_phc && apptProgLookup[String(r.orden_phc)]) || null;
    const progRaw = r.programa || (localFeedbackStore[cid] && localFeedbackStore[cid].programa) || (appt && appt.programa);
    const cargoRaw = r.cargo || (localFeedbackStore[cid] && localFeedbackStore[cid].cargo) || (appt && appt.cargo);
    const srvRaw = r.servicio || r.cup || (localFeedbackStore[cid] && (localFeedbackStore[cid].servicio || localFeedbackStore[cid].cup)) || (appt && (appt.servicio || appt.cup));
    const sedeRaw = r.sede || (localFeedbackStore[cid] && localFeedbackStore[cid].sede) || (appt && appt.sede);

    if (isEspecialistaRetirado(cargoRaw, progRaw, srvRaw, sedeRaw)) return;
    if (isProgramaEspecialistas(progRaw) || String(sedeRaw).toLowerCase() === "especialistas") return;

    const entry = ensureProg(progRaw);

    entry.totalAuditorias++;

    const est = ((r.estado || "") + " " + (r.nota_aclaratoria || "")).toLowerCase();
    const stPhc = (r.estado_phc || "").toLowerCase();

    // Auditorías con estado error (incluyendo error de datos, novedad o divergencia de código/profesional)
    const isError = est.includes("novedad") || est.includes("error") || stPhc.includes("novedad") || stPhc.includes("error") || est.includes("otro codigo") || est.includes("otro profesional") || est.includes("divergencia");
    if (isError) {
      entry.errores++;
      entry.total++;
      if (est.includes("novedad") || est.includes("error") || stPhc.includes("novedad") || stPhc.includes("error")) {
        entry.novedadError++;
      }
      if (est.includes("otro codigo") || est.includes("otro profesional") || est.includes("divergencia")) {
        entry.cupDiff++;
      }
    }
  });

  // 3. Calcular porcentaje de error: auditorías con estado error / total de pendientes reportados en SQL por cada programa
  const list = Object.values(mapProg).map(p => {
    p.totalPendientesSQL = p.totalAuditorias + p.sinAuditar;
    p.pctError = p.totalPendientesSQL > 0 ? ((p.errores / p.totalPendientesSQL) * 100) : 0;
    return p;
  });

  // Ordenar por porcentaje de error de mayor a menor (y en empate por volumen de errores)
  return list.filter(p => p.errores > 0 && !isEspecialistaRetirado(null, p.programa, null, null) && !isProgramaEspecialistas(p.programa)).sort((a, b) => b.pctError - a.pctError || b.errores - a.errores);
}

function renderChartInconsistenciasProgramas(detalle, filteredFb, cachedProgs) {
  const canvas = document.getElementById("chartInconsistenciasProgramas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (chartInconsistenciasProgInst) chartInconsistenciasProgInst.destroy();

  const allProgs = cachedProgs || getInconsistenciasByPrograma(detalle, filteredFb);
  const totalIncons = allProgs.reduce((acc, p) => acc + p.errores, 0);

  // Total de pendientes reportados en SQL en el filtro actual (auditados + sin auditar)
  const auditedIds = new Set((filteredFb || []).map(r => r && r.id_cita ? String(r.id_cita) : "").filter(Boolean));
  let unauditedTotal = 0;
  (detalle || []).forEach(it => {
    if (!it) return;
    if (isEspecialistaRetirado(it.cargo, it.programa, it.servicio || it.cup, it.sede)) return;
    if (isEpocExcludedPending(it)) return;
    if (isProgramaEspecialistas(it.programa) || String(it.sede).toLowerCase() === "especialistas") return;
    const cid = String(it.id_cita || "");
    if (!localFeedbackStore[cid] && !auditedIds.has(cid)) unauditedTotal++;
  });
  const totalPendSQLGlobal = (filteredFb || []).length + unauditedTotal;
  const pctGlobal = totalPendSQLGlobal > 0 ? ((totalIncons / totalPendSQLGlobal) * 100).toFixed(1) : "0.0";

  // Mostrar todos los programas con errores registrados
  const progs = allProgs;
  const badge = document.getElementById("badgeInconsistenciasProg");
  if (badge) {
    badge.textContent = `${totalIncons.toLocaleString("es-CO")} Errores (${pctGlobal}% de ${totalPendSQLGlobal.toLocaleString("es-CO")} Pend. SQL)`;
  }

  // Dimensionar dinámicamente el contenedor con scroll vertical para evitar que Chart.js omita etiquetas
  const wrapper = document.getElementById("wrapperChartInconsistencias");
  if (wrapper) {
    const dynamicHeight = Math.max(320, progs.length * 46 + 56);
    wrapper.style.height = `${dynamicHeight}px`;
    canvas.style.height = `${dynamicHeight}px`;
  }

  if (progs.length === 0) {
    chartInconsistenciasProgInst = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Sin errores de datos registrados'],
        datasets: [{ data: [0], backgroundColor: '#10b981' }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } }
      }
    });
    return;
  }

  const labels = progs.map(p => formatChartProgramLabel(p.programa, 20));
  const rawLabels = progs.map(p => p.programa);
  const errorPctVals = progs.map(p => p.totalPendientesSQL > 0 ? Number(((p.errores / p.totalPendientesSQL) * 100).toFixed(1)) : 0);
  const sinErrorPctVals = progs.map(p => p.totalPendientesSQL > 0 ? Number(Math.max(0, 100 - ((p.errores / p.totalPendientesSQL) * 100)).toFixed(1)) : 100);

  chartInconsistenciasProgInst = new Chart(ctx, {
    type: 'bar',
    plugins: getChartPlugins(),
    data: {
      labels: labels,
      datasets: [
        {
          label: 'Auditorías con Error',
          data: errorPctVals,
          backgroundColor: '#e11d48',
          borderRadius: (ctx) => {
            const idx = ctx.dataIndex;
            return sinErrorPctVals[idx] === 0 ? 4 : { topLeft: 4, bottomLeft: 4, topRight: 0, bottomRight: 0 };
          },
          barPercentage: 0.65,
          categoryPercentage: 0.75
        },
        {
          label: 'Pendientes Sin Error',
          data: sinErrorPctVals,
          backgroundColor: '#0284c7',
          borderRadius: (ctx) => {
            const idx = ctx.dataIndex;
            return errorPctVals[idx] === 0 ? 4 : { topLeft: 0, bottomLeft: 0, topRight: 4, bottomRight: 4 };
          },
          barPercentage: 0.65,
          categoryPercentage: 0.75
        }
      ]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { right: 105, top: 6, bottom: 10, left: 8 } },
      plugins: {
        legend: {
          position: 'top',
          labels: {
            boxWidth: 12,
            font: { size: 10, weight: '600' },
            color: currentTheme === 'dark' ? '#cbd5e1' : '#334155'
          }
        },
        datalabels: {
          display: (ctx) => {
            // Renderizar la etiqueta consolidada al final de la barra apilada al 100%
            if (ctx.datasetIndex === 1) return true;
            if (ctx.datasetIndex === 0 && sinErrorPctVals[ctx.dataIndex] === 0) return true;
            return false;
          },
          anchor: 'end',
          align: 'end',
          offset: 6,
          clip: false,
          color: (ctx) => {
            const p = progs[ctx.dataIndex];
            if (p.pctError >= 50) return currentTheme === 'dark' ? '#fb7185' : '#e11d48';
            if (p.pctError >= 20) return currentTheme === 'dark' ? '#fbbf24' : '#d97706';
            return currentTheme === 'dark' ? '#cbd5e1' : '#1e293b';
          },
          font: { weight: 'bold', size: 9.5 },
          formatter: (value, context) => {
            const p = progs[context.dataIndex];
            return `${p.errores.toLocaleString('es-CO')} / ${p.totalPendientesSQL.toLocaleString('es-CO')} (${p.pctError.toFixed(1)}%)`;
          }
        },
        tooltip: {
          callbacks: {
            title: function (contexts) {
              if (contexts.length > 0) {
                return progs[contexts[0].dataIndex].programa;
              }
              return '';
            },
            label: function (context) {
              const p = progs[context.dataIndex];
              if (context.datasetIndex === 0) {
                return ` Auditorías con Error: ${p.errores.toLocaleString('es-CO')} (${p.pctError.toFixed(1)}%)`;
              } else {
                const sinErr = Math.max(0, p.totalPendientesSQL - p.errores);
                const pctSinErr = p.totalPendientesSQL > 0 ? ((sinErr / p.totalPendientesSQL) * 100).toFixed(1) : "0.0";
                return ` Pendientes Sin Error: ${sinErr.toLocaleString('es-CO')} (${pctSinErr}%)`;
              }
            },
            afterBody: function (contexts) {
              if (contexts.length > 0) {
                const p = progs[contexts[0].dataIndex];
                return [
                  ` ─────────────────────`,
                  ` Total Pendientes SQL: ${p.totalPendientesSQL.toLocaleString('es-CO')} (Auditadas: ${p.totalAuditorias.toLocaleString('es-CO')} | Sin auditar: ${p.sinAuditar.toLocaleString('es-CO')})`
                ];
              }
            }
          }
        }
      },
      onClick: (e, activeElements) => {
        if (activeElements.length > 0) {
          const index = activeElements[0].index;
          const prog = rawLabels[index];
          toggleFilter("programa", prog);
        }
      },
      scales: {
        x: {
          stacked: true,
          min: 0,
          max: 100,
          grid: {
            display: true,
            color: currentTheme === 'dark' ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.05)'
          },
          ticks: {
            display: true,
            stepSize: 25,
            callback: (val) => val + '%',
            color: currentTheme === 'dark' ? '#94a3b8' : '#64748b',
            font: { size: 9, weight: '600' }
          }
        },
        y: {
          stacked: true,
          grid: { display: false },
          afterFit: function (axis) {
            if (axis.width < 152) {
              axis.width = 152;
            }
          },
          ticks: {
            autoSkip: false,
            color: currentTheme === 'dark' ? '#cbd5e1' : '#1e293b',
            font: { size: 9, weight: '600' },
            padding: 6
          }
        }
      }
    }
  });
}

function renderTblInconsistenciasProgramas(detalle, filteredFb, cachedProgs) {
  const tbody = document.getElementById("tbodyInconsistenciasProgramas");
  if (!tbody) return;
  tbody.innerHTML = "";

  const progs = cachedProgs || getInconsistenciasByPrograma(detalle, filteredFb);

  if (progs.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding: 18px; color: #64748b;">No se detectaron errores de datos con los filtros seleccionados</td></tr>';
    return;
  }

  progs.forEach(p => {
    const pctStr = p.pctError.toFixed(1);
    let badgeStyle = "background: #e0f2fe; color: #0369a1; font-weight: 600;";
    if (p.pctError >= 50) {
      badgeStyle = "background: #ffe4e6; color: #be123c; font-weight: 700;";
    } else if (p.pctError >= 20) {
      badgeStyle = "background: #fef3c7; color: #b45309; font-weight: 700;";
    }

    const tr = document.createElement("tr");
    tr.style.cursor = "pointer";
    tr.title = `Haz clic para filtrar por el programa ${p.programa} (Auditadas: ${p.totalAuditorias} | Sin Auditar: ${p.sinAuditar})`;
    tr.onclick = () => toggleFilter("programa", p.programa);

    tr.innerHTML = `
      <td style="font-weight: 600; color: #0284c7;">${escapeHtml(p.programa)}</td>
      <td style="text-align: right; font-weight: 600;">${p.totalPendientesSQL.toLocaleString("es-CO")}</td>
      <td style="text-align: right;"><span class="badge-analytics" style="background:#ffe4e6; color:#be123c; font-weight:700;">${p.errores.toLocaleString("es-CO")}</span></td>
      <td style="text-align: right;"><span class="badge-analytics" style="${badgeStyle}">${pctStr}%</span></td>
    `;
    tbody.appendChild(tr);
  });
}

// =========================================================================
// MÓDULO DE RESOLUTIVIDAD POST-AUDITORÍA
// =========================================================================
function computeResolutividadPostAuditoria(filteredFbByCita) {
  // Tiene en cuenta las historias donde el auditor confirmó que la historia seguía abierta (En progreso o Pendiente)
  // y cuántas de ellas se cerraron en una auditoría posterior.
  // Tiene en cuenta: universo auditado pendiente, historias resueltas e historias sin resolver.
  let universo = 0;
  let resueltas = 0;
  let sinResolver = 0;

  (filteredFbByCita || []).forEach(fb => {
    if (!fb || !fb.id_cita) return;
    const cid = String(fb.id_cita);

    // Obtener historial completo de auditorías (cronológico de 1ra a última)
    const localRec = localFeedbackStore[cid] || {};
    let auditList = [];
    if (Array.isArray(fb.historial) && fb.historial.length > 0) {
      auditList = [...fb.historial];
    } else if (Array.isArray(localRec.historial) && localRec.historial.length > 0) {
      auditList = [...localRec.historial];
    }

    // Agregar la gestión actual como último estado
    const currentSnapshot = {
      estado: fb.estado || localRec.estado || "",
      nota_aclaratoria: fb.nota_aclaratoria || localRec.nota_aclaratoria || "",
      estado_phc: fb.estado_phc || localRec.estado_phc || "",
      observacion: fb.observacion || localRec.observacion || "",
      auditor: fb.auditor || localRec.auditor || "",
      fecha_gestion: fb.fecha_gestion || localRec.fecha_gestion || ""
    };
    auditList.push(currentSnapshot);

    // Buscar si existió una 1ra auditoría que confirmó la historia como abierta
    let primerAuditPendiente = null;
    let indexPrimerPendiente = -1;

    for (let i = 0; i < auditList.length; i++) {
      const a = auditList[i];
      const stPhc = String(a.estado_phc || "").toLowerCase().trim();
      const stFb = String(a.estado || a.nota_aclaratoria || "").toLowerCase().trim();

      const esAbierta = (stPhc === "en progreso" || stPhc === "pendiente") ||
        (stFb.includes("progreso") || stFb.includes("sin evidencia") || stFb.includes("caida del sistema") || stFb.includes("no iniciada"));

      if (esAbierta) {
        primerAuditPendiente = a;
        indexPrimerPendiente = i;
        break;
      }
    }

    // Si nunca fue auditada como pendiente/en progreso, no entra en este universo
    if (!primerAuditPendiente) return;

    universo++;

    // Verificar si en una auditoría posterior a esa primera fue cerrada
    let resueltaPosterior = false;
    for (let j = indexPrimerPendiente + 1; j < auditList.length; j++) {
      const postAudit = auditList[j];
      const stPhc = String(postAudit.estado_phc || "").toLowerCase().trim();
      const stFb = String(postAudit.estado || postAudit.nota_aclaratoria || "").toLowerCase().trim();

      const esCerrada = isResolvedAuditState(stFb, stPhc) ||
        stPhc.includes("finalizada") || stPhc.includes("cerrada") ||
        stFb.includes("cerrada") || stFb.includes("finaliz") || stFb.includes("inasistencia") || stFb.includes("novedad") || stFb.includes("otro profesional");

      if (esCerrada) {
        resueltaPosterior = true;
        break;
      }
    }

    if (resueltaPosterior) {
      resueltas++;
    } else {
      sinResolver++;
    }
  });

  const pctResolutividad = universo > 0 ? Number(((resueltas / universo) * 100).toFixed(1)) : 0;
  return { universo, resueltas, sinResolver, pctResolutividad };
}

function renderChartResolutividadPostAuditoria(filteredFbByCita) {
  const canvas = document.getElementById("chartResolutividadPostAuditoria");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (chartResolutividadPostAuditoriaInst) chartResolutividadPostAuditoriaInst.destroy();
  const metrics = computeResolutividadPostAuditoria(filteredFbByCita);
  const { universo, resueltas, sinResolver, pctResolutividad } = metrics;

  // Actualizar badges e indicadores de texto en el encabezado y pie de la tarjeta
  const elBadge = document.getElementById("badgeResolutividadPct");
  if (elBadge) {
    elBadge.textContent = `${pctResolutividad}% Resueltas`;
    elBadge.style.background = pctResolutividad >= 50 ? "#ccfbf1" : (pctResolutividad >= 20 ? "#fef3c7" : "#fee2e2");
    elBadge.style.color = pctResolutividad >= 50 ? "#0f766e" : (pctResolutividad >= 20 ? "#b45309" : "#991b1b");
  }

  const elUniv = document.getElementById("lblResUniverso");
  const elCerr = document.getElementById("lblResCerradas");
  const elSin = document.getElementById("lblResSinResolver");
  if (elUniv) elUniv.textContent = universo.toLocaleString("es-CO");
  if (elCerr) elCerr.textContent = resueltas.toLocaleString("es-CO");
  if (elSin) elSin.textContent = sinResolver.toLocaleString("es-CO");

  if (universo === 0) {
    chartResolutividadPostAuditoriaInst = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Sin historias en seguimiento de re-auditoría'],
        datasets: [{ data: [1], backgroundColor: ['#cbd5e1'] }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } }
      }
    });
    return;
  }


  if (chartResolutividadPostAuditoriaInst) chartResolutividadPostAuditoriaInst.destroy();
  chartResolutividadPostAuditoriaInst = new Chart(ctx, {
    type: 'doughnut',
    plugins: getChartPlugins(),
    data: {
      labels: ['Resueltas posterior a 1ra auditoría', 'Sin resolver (Siguen pendientes)'],
      datasets: [{
        data: [resueltas, sinResolver],
        backgroundColor: ['#0d9488', '#f59e0b'],
        hoverBackgroundColor: ['#0f766e', '#d97706'],
        borderWidth: 2,
        borderColor: currentTheme === 'dark' ? '#1e293b' : '#ffffff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '62%',
      layout: { padding: { left: 4, right: 6, top: 4, bottom: 8 } },
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            boxWidth: 10,
            font: { size: 9.5, weight: '600' },
            color: currentTheme === 'dark' ? '#cbd5e1' : '#334155',
            padding: 6
          }
        },
        datalabels: {
          display: true,
          color: '#ffffff',
          font: { weight: 'bold', size: 10.5 },
          formatter: (v) => {
            if (!v || universo === 0) return '';
            const pct = ((v / universo) * 100).toFixed(0);
            return pct >= 5 ? `${pct}%` : '';
          }
        },
        tooltip: {
          callbacks: {
            label: function (context) {
              const val = context.raw || 0;
              const pct = universo > 0 ? ((val / universo) * 100).toFixed(1) : 0;
              return ` ${context.label}: ${val.toLocaleString('es-CO')} (${pct}%)`;
            },
            afterBody: function () {
              return [
                ` ─────────────────────────`,
                ` Universo auditado pendiente: ${universo.toLocaleString('es-CO')}`
              ];
            }
          }
        }
      }
    }
  });
}

// =========================================================================
// GRÁFICO TIPO TORTA: CIERRE FORZADO DE HISTORIAS VS UNIVERSO DE HISTORIAS
// =========================================================================
function renderChartCierreForzado(data, totalReportadosSql) {
  const canvas = document.getElementById("chartCierreForzado");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (chartCierreForzadoInst) chartCierreForzadoInst.destroy();

  const cf = (data && data.cierres_forzados_summary) || {
    total_forzados: 0,
    por_retiro_profesional: 0,
    por_automatico: 0,
    forzados_auditados: 0,
    forzados_sin_auditar: 0,
    pendientes_activos: (data && Array.isArray(data.detalle_pendientes)) ? data.detalle_pendientes.length : 0
  };

  const porRetiro = Number(cf.por_retiro_profesional || 0);
  const porAutomatico = Number(cf.por_automatico !== undefined ? cf.por_automatico : (cf.por_no_atencion || 0));
  const totalForzados = porRetiro + porAutomatico;
  const forzadosSinAuditar = Number(cf.forzados_sin_auditar || 0);

  // Universo total de historias en seguimiento = historias reportadas activas/auditadas + cierres forzados sin auditar
  const baseSql = Math.max(Number(totalReportadosSql || 0), Number(cf.pendientes_activos || 0));
  const universo = Math.max(totalForzados, baseSql + forzadosSinAuditar);
  const restoUniverso = Math.max(0, universo - totalForzados);
  const pctForzado = universo > 0 ? ((totalForzados / universo) * 100).toFixed(1) : "0.0";

  // Referencia informativa sobre universo clínico total de citas realizadas (si existe)
  const totalClinico = (data && data.demora_totales && Number(data.demora_totales.total_asignadas || 0)) || 0;
  const pctSobreClinico = totalClinico > 0 ? ((totalForzados / totalClinico) * 100).toFixed(2) : null;

  const badge = document.getElementById("badgeCierreForzadoPct");
  if (badge) {
    badge.textContent = `${pctForzado}% Cierre Forzado (${totalForzados.toLocaleString("es-CO")} / ${universo.toLocaleString("es-CO")})`;
  }
  const elUniv = document.getElementById("lblCfUniverso");
  const elRet = document.getElementById("lblCfRetiro");
  const elAuto = document.getElementById("lblCfAutomatico") || document.getElementById("lblCfNoAtencion");
  if (elUniv) elUniv.textContent = universo.toLocaleString("es-CO");
  if (elRet) elRet.textContent = porRetiro.toLocaleString("es-CO");
  if (elAuto) elAuto.textContent = porAutomatico.toLocaleString("es-CO");

  if (universo === 0) {
    chartCierreForzadoInst = new Chart(ctx, {
      type: 'pie',
      data: {
        labels: ['Sin registros en el período'],
        datasets: [{ data: [1], backgroundColor: ['#cbd5e1'] }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
    });
    return;
  }

  const slices = [];
  if (porRetiro > 0) {
    slices.push({ label: 'Cierre forzado por retiro de profesional', value: porRetiro, color: '#7c3aed', hover: '#6d28d9' });
  }
  if (porAutomatico > 0) {
    slices.push({ label: 'Cierre forzado automático', value: porAutomatico, color: '#ea580c', hover: '#c2410c' });
  }
  slices.push({ label: 'Universo en seguimiento / Resueltas', value: restoUniverso, color: '#0ea5e9', hover: '#0284c7' });

  chartCierreForzadoInst = new Chart(ctx, {
    type: 'pie',
    plugins: getChartPlugins(),
    data: {
      labels: slices.map(s => s.label),
      datasets: [{
        data: slices.map(s => s.value),
        backgroundColor: slices.map(s => s.color),
        hoverBackgroundColor: slices.map(s => s.hover),
        borderWidth: 2,
        borderColor: currentTheme === 'dark' ? '#1e293b' : '#ffffff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { left: 4, right: 6, top: 4, bottom: 6 } },
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            boxWidth: 10,
            font: { size: 9, weight: '600' },
            color: currentTheme === 'dark' ? '#cbd5e1' : '#334155',
            padding: 5
          }
        },
        datalabels: {
          display: true,
          color: '#ffffff',
          font: { weight: 'bold', size: 10 },
          formatter: (v) => {
            if (!v || universo === 0) return '';
            const pct = (v / universo) * 100;
            return pct >= 4 ? `${pct.toFixed(1)}%` : '';
          }
        },
        tooltip: {
          callbacks: {
            label: function (context) {
              const val = context.raw || 0;
              const pct = universo > 0 ? ((val / universo) * 100).toFixed(2) : "0.00";
              return ` ${context.label}: ${val.toLocaleString('es-CO')} (${pct}%)`;
            },
            afterBody: function () {
              const lines = [
                ` ─────────────────────────`,
                ` Total cierre forzado: ${totalForzados.toLocaleString('es-CO')} (${pctForzado}%)`,
                ` Universo seguimiento: ${universo.toLocaleString('es-CO')}`
              ];
              if (pctSobreClinico !== null) {
                lines.push(` % sobre total citas clínicas (${totalClinico.toLocaleString('es-CO')}): ${pctSobreClinico}%`);
              }
              return lines;
            }
          }
        }
      }
    }
  });
}

// =========================================================================
// MÓDULO ANÁLISIS DE DEMORAS EN EL CIERRE DE ATENCIONES (MÉDICOS, SEDES, MESES)
// =========================================================================

function switchDemoraMedicosMode(mode) {
  demoraMedicosMode = mode;
  const btnV = document.getElementById("btnDemoraMedicosVol");
  const btnP = document.getElementById("btnDemoraMedicosPct");
  if (btnV) btnV.classList.toggle("active", mode === "volumen");
  if (btnP) btnP.classList.toggle("active", mode === "pct");
  const data = applyClientFiltersToData(rawDashboardData, currentFilters);
  renderChartDemoraMedicos(data.demora_medicos, mode);
}

function switchDemoraSedesMode(mode) {
  demoraSedesMode = mode;
  const btnV = document.getElementById("btnDemoraSedesVol");
  const btnP = document.getElementById("btnDemoraSedesPct");
  if (btnV) btnV.classList.toggle("active", mode === "volumen");
  if (btnP) btnP.classList.toggle("active", mode === "pct");
  const data = applyClientFiltersToData(rawDashboardData, currentFilters);
  renderChartDemoraSedes(data.demora_sedes, mode);
}

function switchDemoraMesesMode(mode) {
  demoraMesesMode = mode;
  const btnC = document.getElementById("btnDemoraMesesComp");
  const btnP = document.getElementById("btnDemoraMesesPct");
  if (btnC) btnC.classList.toggle("active", mode === "comparativa");
  if (btnP) btnP.classList.toggle("active", mode === "pct");
  const data = applyClientFiltersToData(rawDashboardData, currentFilters);
  renderChartDemoraMeses(data.demora_meses, mode);
}

// 1. GRÁFICO DE MÉDICOS - CIERRE DE HISTORIAS (HISTORIAS CERRADAS VS PENDIENTES)
function renderChartDemoraMedicos(medicosData, mode = "volumen", isInternalFilter = false) {
  const canvas = document.getElementById("chartDemoraMedicos");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (chartDemoraMedicosInst) chartDemoraMedicosInst.destroy();
  if (!isInternalFilter) {
    lastDemoraMedicosData = medicosData;
    lastDemoraMedicosMode = mode;
  }

  let list = (medicosData || []).filter(m => {
    if (!m) return false;
    if (m.pendientes > 0) return true;
    if (isInternalFilter || (medicosData.length === 1 && m.total > 0)) return true;
    return false;
  });

  // Ordenar estrictamente de mayor a menor porcentaje de historias en progreso (menor a mayor % de historias cerradas)
  list.sort((a, b) => {
    const pctA = Number(a.pct_demora !== undefined ? a.pct_demora : (100.0 - (a.pct_cerradas || 0)));
    const pctB = Number(b.pct_demora !== undefined ? b.pct_demora : (100.0 - (b.pct_cerradas || 0)));
    const diffPct = pctB - pctA;
    if (Math.abs(diffPct) > 0.001) return diffPct;
    const rawRatioA = (a.total || 0) > 0 ? (a.pendientes || 0) / a.total : 0;
    const rawRatioB = (b.total || 0) > 0 ? (b.pendientes || 0) / b.total : 0;
    if (Math.abs(rawRatioB - rawRatioA) > 0.000001) return rawRatioB - rawRatioA;
    return (b.pendientes || 0) - (a.pendientes || 0) || (b.total || 0) - (a.total || 0);
  });

  const topMeds = list;

  const wrapper = document.getElementById("wrapperChartDemoraMedicos");

  if (topMeds.length === 0) {
    if (wrapper) wrapper.style.height = "260px";
    canvas.style.height = "260px";
    chartDemoraMedicosInst = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Sin historias en progreso registradas en médicos'],
        datasets: [{ data: [100], backgroundColor: '#10b981' }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } }
      }
    });
    return;
  }

  // Altura dinámica: 28px por barra dentro del contenedor scrollable
  const calcHeight = Math.max(260, topMeds.length * 28);
  if (wrapper) {
    wrapper.style.height = `${calcHeight}px`;
  }
  canvas.style.height = `${calcHeight}px`;

  const labels = topMeds.map(m => toNomPropio(m["NOMBRE PROFESIONAL"] || ""));
  const rawLabels = topMeds.map(m => m["NOMBRE PROFESIONAL"] || "");
  const demoraPctVals = topMeds.map(m => {
    const raw = Number((m.pct_demora || 0).toFixed(1));
    return (m.pendientes > 0 && raw === 0) ? 0.1 : raw;
  });
  const cerradasPctVals = topMeds.map((m, i) => Number((100.0 - demoraPctVals[i]).toFixed(1)));

  chartDemoraMedicosInst = new Chart(ctx, {
    type: 'bar',
    plugins: getChartPlugins(),
    data: {
      labels: labels,
      datasets: [
        {
          label: 'Historias Cerradas (%)',
          data: cerradasPctVals,
          backgroundColor: currentTheme === 'dark' ? '#0d9488' : '#059669',
          borderColor: currentTheme === 'dark' ? '#14b8a6' : '#047857',
          borderWidth: 1,
          borderRadius: (ctx) => {
            const idx = ctx.dataIndex;
            return demoraPctVals[idx] === 0 ? 4 : { topLeft: 4, bottomLeft: 4, topRight: 0, bottomRight: 0 };
          },
          barPercentage: 0.72,
          categoryPercentage: 0.85
        },
        {
          label: 'Historias En Progreso (%)',
          data: demoraPctVals,
          backgroundColor: currentTheme === 'dark' ? '#f43f5e' : '#e11d48',
          borderColor: currentTheme === 'dark' ? '#fb7185' : '#be123c',
          borderWidth: 1,
          borderRadius: (ctx) => {
            const idx = ctx.dataIndex;
            return cerradasPctVals[idx] === 0 ? 4 : { topLeft: 0, bottomLeft: 0, topRight: 4, bottomRight: 4 };
          },
          barPercentage: 0.72,
          categoryPercentage: 0.85
        }
      ]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { left: 16, right: 38, top: 4, bottom: 4 } },
      plugins: {
        legend: {
          display: false
        },
        datalabels: {
          display: (ctx) => {
            // Renderizar la etiqueta consolidada al final de la barra apilada al 100%
            if (ctx.datasetIndex === 1) return true;
            if (ctx.datasetIndex === 0 && (demoraPctVals[ctx.dataIndex] === 0 || !demoraPctVals[ctx.dataIndex])) return true;
            return false;
          },
          anchor: 'end',
          align: 'end',
          offset: 8,
          clip: false,
          color: (ctx) => {
            const pct = Number(demoraPctVals[ctx.dataIndex] || 0);
            if (pct >= 50) return currentTheme === 'dark' ? '#fb7185' : '#e11d48';
            if (pct >= 20) return currentTheme === 'dark' ? '#fbbf24' : '#d97706';
            if (pct >= 10) return currentTheme === 'dark' ? '#f59e0b' : '#b45309';
            return currentTheme === 'dark' ? '#cbd5e1' : '#1e293b';
          },
          font: { weight: 'bold', size: 9.5 },
          formatter: (value, context) => {
            const pct = Number(demoraPctVals[context.dataIndex] || 0).toFixed(1);
            return `${pct}%`;
          }
        },
        tooltip: {
          callbacks: {
            title: (contexts) => contexts.length ? topMeds[contexts[0].dataIndex]["NOMBRE PROFESIONAL"] : '',
            label: (context) => {
              const m = topMeds[context.dataIndex];
              const cerradasCount = m.cerradas !== undefined ? m.cerradas : Math.max(0, m.total - m.pendientes);
              if (context.datasetIndex === 0) {
                return ` ✅ Historias Cerradas: ${cerradasCount.toLocaleString('es-CO')} (${context.raw}%)`;
              } else {
                return ` ⏳ En Progreso: ${m.pendientes.toLocaleString('es-CO')} (${context.raw}%)`;
              }
            },
            afterBody: (contexts) => {
              if (!contexts.length) return [];
              const m = topMeds[contexts[0].dataIndex];
              const sedeInfo = m["NOMBRE IPS"] ? ` 🏥 Sede: ${m["NOMBRE IPS"]}` : "";
              const idInfo = m.identificacion && m.identificacion !== "N/A" ? ` 🪪 Cédula: ${m.identificacion}` : "";
              return [
                ` ─────────────────────────`,
                ` 📋 Total Historias Generadas: ${m.total.toLocaleString('es-CO')} (100.0%)`,
                sedeInfo,
                idInfo
              ].filter(Boolean);
            }
          }
        }
      },
      onClick: (e, activeElements) => {
        if (activeElements.length > 0) {
          const index = activeElements[0].index;
          const prof = rawLabels[index];
          toggleFilter("profesional", prof);
        }
      },
      scales: {
        x: {
          stacked: true,
          min: 0,
          max: 100,
          grid: { color: currentTheme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)' },
          ticks: {
            stepSize: 25,
            callback: (v) => v + '%',
            color: currentTheme === 'dark' ? '#cbd5e1' : '#1e293b',
            font: { size: 9 }
          }
        },
        y: {
          stacked: true,
          grid: { display: false },
          afterFit: function (axis) {
            if (axis.width < 185) {
              axis.width = 185;
            }
          },
          ticks: {
            color: currentTheme === 'dark' ? '#cbd5e1' : '#1e293b',
            font: { size: 9.5, weight: '600' },
            padding: 6
          }
        }
      }
    }
  });
}

// 2. GRÁFICO DE SEDES - CIERRE DE HISTORIAS (HISTORIAS CERRADAS VS PENDIENTES)
function renderChartDemoraSedes(sedesData, mode = "volumen", targetCanvasId = "chartDemoraSedes") {
  const canvas = document.getElementById(targetCanvasId);
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  if (targetCanvasId === "chartSedesPct") {
    if (chartSedesPctInst) chartSedesPctInst.destroy();
  } else {
    if (chartDemoraSedesInst) chartDemoraSedesInst.destroy();
  }

  let list = (sedesData || []).filter(s => {
    if (!s) return false;
    if (s.pendientes > 0) return true;
    if (sedesData.length === 1 && s.total > 0) return true;
    return false;
  });

  // Ordenar estrictamente de mayor a menor porcentaje de historias en progreso (menor a mayor % de historias cerradas)
  list.sort((a, b) => {
    const pctA = Number(a.pct_demora !== undefined ? a.pct_demora : (100.0 - (a.pct_cerradas || 0)));
    const pctB = Number(b.pct_demora !== undefined ? b.pct_demora : (100.0 - (b.pct_cerradas || 0)));
    const diffPct = pctB - pctA;
    if (Math.abs(diffPct) > 0.001) return diffPct;
    const rawRatioA = (a.total || 0) > 0 ? (a.pendientes || 0) / a.total : 0;
    const rawRatioB = (b.total || 0) > 0 ? (b.pendientes || 0) / b.total : 0;
    if (Math.abs(rawRatioB - rawRatioA) > 0.000001) return rawRatioB - rawRatioA;
    return (b.pendientes || 0) - (a.pendientes || 0) || (b.total || 0) - (a.total || 0);
  });

  const topSedes = list;

  const wrapper = (targetCanvasId === "chartDemoraSedes")
    ? document.getElementById("wrapperChartDemoraSedes")
    : (targetCanvasId === "chartSedesPct" ? document.getElementById("wrapperChartSedesPct") : null);

  if (topSedes.length === 0) {
    if (wrapper) wrapper.style.height = "260px";
    canvas.style.height = "260px";
    const emptyChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Sin historias pendientes registradas en sedes'],
        datasets: [{ data: [100], backgroundColor: '#10b981' }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
    });
    if (targetCanvasId === "chartSedesPct") chartSedesPctInst = emptyChart;
    else chartDemoraSedesInst = emptyChart;
    return;
  }

  if (wrapper) {
    const calcHeight = Math.max(260, topSedes.length * 28);
    wrapper.style.height = `${calcHeight}px`;
    canvas.style.height = `${calcHeight}px`;
  }

  const labels = topSedes.map(s => s["NOMBRE IPS"] || s.sede || "Desconocida");
  const demoraPctVals = topSedes.map(s => {
    const raw = Number((s.pct_demora || 0).toFixed(1));
    return (s.pendientes > 0 && raw === 0) ? 0.1 : raw;
  });
  const cerradasPctVals = topSedes.map((s, i) => Number((100.0 - demoraPctVals[i]).toFixed(1)));

  const newChart = new Chart(ctx, {
    type: 'bar',
    plugins: getChartPlugins(),
    data: {
      labels: labels,
      datasets: [
        {
          label: 'Historias Cerradas (%)',
          data: cerradasPctVals,
          backgroundColor: currentTheme === 'dark' ? '#0d9488' : '#059669',
          borderColor: currentTheme === 'dark' ? '#14b8a6' : '#047857',
          borderWidth: 1,
          borderRadius: { topLeft: 4, bottomLeft: 4 },
          barPercentage: 0.72,
          categoryPercentage: 0.85,
          datalabels: {
            display: (ctx) => ctx.dataset.data[ctx.dataIndex] >= 10.0,
            anchor: 'center',
            align: 'center',
            color: '#ffffff',
            font: { weight: 'bold', size: 9 },
            formatter: (value) => `${value}%`
          }
        },
        {
          label: 'Historias En Progreso (%)',
          data: demoraPctVals,
          backgroundColor: currentTheme === 'dark' ? '#f43f5e' : '#e11d48',
          borderColor: currentTheme === 'dark' ? '#fb7185' : '#be123c',
          borderWidth: 1,
          borderRadius: { topRight: 4, bottomRight: 4 },
          barPercentage: 0.72,
          categoryPercentage: 0.85,
          datalabels: {
            display: (ctx) => ctx.dataset.data[ctx.dataIndex] > 0,
            anchor: (ctx) => (ctx.dataset.data[ctx.dataIndex] >= 6.0 ? 'center' : 'end'),
            align: (ctx) => (ctx.dataset.data[ctx.dataIndex] >= 6.0 ? 'center' : 'end'),
            offset: (ctx) => (ctx.dataset.data[ctx.dataIndex] >= 6.0 ? 0 : 4),
            color: (ctx) => (ctx.dataset.data[ctx.dataIndex] >= 6.0 ? '#ffffff' : (currentTheme === 'dark' ? '#fb7185' : '#e11d48')),
            font: { weight: 'bold', size: 9 },
            formatter: (value) => `${value}%`
          }
        }
      ]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { right: 48, top: 4, bottom: 4, left: 6 } },
      plugins: {
        legend: {
          display: false
        },
        tooltip: {
          callbacks: {
            title: (contexts) => contexts.length ? topSedes[contexts[0].dataIndex]["NOMBRE IPS"] : '',
            label: (context) => {
              const s = topSedes[context.dataIndex];
              const cerradasCount = s.cerradas !== undefined ? s.cerradas : Math.max(0, s.total - s.pendientes);
              if (context.datasetIndex === 0) {
                return ` ✅ Historias Cerradas: ${cerradasCount.toLocaleString('es-CO')} (${context.raw}%)`;
              } else {
                return ` ⏳ En Progreso: ${s.pendientes.toLocaleString('es-CO')} (${context.raw}%)`;
              }
            },
            afterBody: (contexts) => {
              if (!contexts.length) return [];
              const s = topSedes[contexts[0].dataIndex];
              return [
                ` ─────────────────────────`,
                ` 📋 Total Historias Generadas: ${s.total.toLocaleString('es-CO')} (100.0%)`
              ];
            }
          }
        }
      },
      onClick: (e, activeElements) => {
        if (activeElements.length > 0) {
          const index = activeElements[0].index;
          const sede = labels[index];
          toggleFilter("sede", sede);
        }
      },
      scales: {
        x: {
          stacked: true,
          min: 0,
          max: 100,
          grid: { color: currentTheme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)' },
          ticks: {
            callback: (v) => v + '%',
            color: currentTheme === 'dark' ? '#cbd5e1' : '#1e293b',
            font: { size: 9 }
          }
        },
        y: {
          stacked: true,
          grid: { display: false },
          ticks: {
            color: currentTheme === 'dark' ? '#cbd5e1' : '#1e293b',
            font: { size: 9.5, weight: '600' }
          }
        }
      }
    }
  });

  if (targetCanvasId === "chartSedesPct") chartSedesPctInst = newChart;
  else chartDemoraSedesInst = newChart;
}

// 3. GRÁFICO DE MESES - CIERRE DE HISTORIAS (HISTORIAS CERRADAS VS EN PROGRESO)
function renderChartDemoraMeses(mesesData, mode = "comparativa", targetCanvasId = "chartDemoraMeses") {
  const canvas = document.getElementById(targetCanvasId);
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  if (targetCanvasId === "chartMeses") {
    if (chartMesesInst) chartMesesInst.destroy();
  } else {
    if (chartDemoraMesesInst) chartDemoraMesesInst.destroy();
  }

  const list = (mesesData || []).filter(m => m && (m.pendientes > 0 || m.total > 0));

  if (list.length === 0) {
    const emptyChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Sin historias en progreso'],
        datasets: [{ data: [0], backgroundColor: 'transparent' }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          datalabels: { display: false },
          tooltip: { enabled: false }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: currentTheme === 'dark' ? '#94a3b8' : '#64748b' } },
          y: { display: false, max: 100 }
        }
      }
    });
    if (targetCanvasId === "chartMeses") chartMesesInst = emptyChart;
    else chartDemoraMesesInst = emptyChart;
    return;
  }

  const labels = list.map(m => {
    const mesNom = m["Nombre del mes"] || "";
    return mesNom.charAt(0).toUpperCase() + mesNom.slice(1);
  });
  const cerradasPctVals = list.map(m => Number(m.pct_cerradas !== undefined ? m.pct_cerradas : (100.0 - (m.pct_demora || 0)).toFixed(1)));
  const demoraPctVals = list.map(m => Number((m.pct_demora || 0).toFixed(1)));

  let chartDatasets = [];
  let isStacked = true;

  if (mode === "pct") {
    isStacked = false;
    const bgColors = demoraPctVals.map(p => {
      if (p >= 50) return '#e11d48';
      if (p >= 20) return '#f59e0b';
      return '#10b981';
    });
    chartDatasets = [
      {
        label: '% Historias En Progreso',
        data: demoraPctVals,
        backgroundColor: bgColors,
        borderRadius: 4,
        barPercentage: 0.5,
        categoryPercentage: 0.6,
        datalabels: {
          display: true,
          anchor: 'end',
          align: 'top',
          color: currentTheme === 'dark' ? '#cbd5e1' : '#0f172a',
          font: { weight: 'bold', size: 10 },
          formatter: (value) => `${value}%`
        }
      }
    ];
  } else {
    // 100% Stacked Bar Chart
    chartDatasets = [
      {
        label: 'Historias Cerradas (%)',
        data: cerradasPctVals,
        backgroundColor: currentTheme === 'dark' ? '#0d9488' : '#059669',
        borderColor: currentTheme === 'dark' ? '#14b8a6' : '#047857',
        borderWidth: 1,
        borderRadius: { topLeft: 4, bottomLeft: 4 },
        barPercentage: 0.65,
        categoryPercentage: 0.75,
        datalabels: {
          display: (ctx) => ctx.dataset.data[ctx.dataIndex] >= 10.0,
          anchor: 'center',
          align: 'center',
          color: '#ffffff',
          font: { weight: 'bold', size: 10 },
          formatter: (value) => `${value}%`
        }
      },
      {
        label: 'Historias En Progreso (%)',
        data: demoraPctVals,
        backgroundColor: currentTheme === 'dark' ? '#f43f5e' : '#e11d48',
        borderColor: currentTheme === 'dark' ? '#fb7185' : '#be123c',
        borderWidth: 1,
        borderRadius: { topRight: 4, bottomRight: 4 },
        barPercentage: 0.65,
        categoryPercentage: 0.75,
        datalabels: {
          display: (ctx) => ctx.dataset.data[ctx.dataIndex] > 0,
          anchor: (ctx) => (ctx.dataset.data[ctx.dataIndex] >= 6.0 ? 'center' : 'end'),
          align: (ctx) => (ctx.dataset.data[ctx.dataIndex] >= 6.0 ? 'center' : 'top'),
          offset: (ctx) => (ctx.dataset.data[ctx.dataIndex] >= 6.0 ? 0 : 2),
          clip: false,
          color: (ctx) => (ctx.dataset.data[ctx.dataIndex] >= 6.0 ? '#ffffff' : (currentTheme === 'dark' ? '#fb7185' : '#e11d48')),
          font: { weight: 'bold', size: 10 },
          formatter: (value) => `${value}%`
        }
      }
    ];
  }

  const newChart = new Chart(ctx, {
    type: 'bar',
    plugins: getChartPlugins(),
    data: {
      labels: labels,
      datasets: chartDatasets
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { top: 24, right: 15, bottom: 15, left: 10 } },
      plugins: {
        legend: {
          display: false
        },
        tooltip: {
          callbacks: {
            title: (contexts) => contexts.length ? labels[contexts[0].dataIndex] : '',
            label: (context) => {
              const m = list[context.dataIndex];
              const cerradasCount = m.cerradas !== undefined ? m.cerradas : Math.max(0, m.total - m.pendientes);
              if (mode === "pct") {
                return ` 📊 Historias En Progreso: ${context.raw}%`;
              }
              if (context.datasetIndex === 0) {
                return ` ✅ Historias Cerradas: ${cerradasCount.toLocaleString('es-CO')} (${context.raw}%)`;
              } else {
                return ` ⏳ En Progreso: ${m.pendientes.toLocaleString('es-CO')} (${context.raw}%)`;
              }
            },
            afterBody: (contexts) => {
              if (!contexts.length) return [];
              const m = list[contexts[0].dataIndex];
              return [
                ` ─────────────────────────`,
                ` 📋 Total Historias Generadas: ${m.total.toLocaleString('es-CO')} (100.0%)`
              ];
            }
          }
        }
      },
      onClick: (e, activeElements) => {
        if (activeElements.length > 0) {
          const index = activeElements[0].index;
          const clickedMes = list[index]["Nombre del mes"];
          toggleFilter("mes", clickedMes);
        }
      },
      scales: {
        x: {
          stacked: isStacked,
          grid: { display: false },
          ticks: {
            color: currentTheme === 'dark' ? '#cbd5e1' : '#1e293b',
            font: { size: 10.5, weight: '600' }
          }
        },
        y: {
          stacked: isStacked,
          min: 0,
          max: isStacked ? 100 : undefined,
          grid: { color: currentTheme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)' },
          ticks: {
            callback: (v) => v + '%',
            color: currentTheme === 'dark' ? '#94a3b8' : '#64748b'
          }
        }
      }
    }
  });

  if (targetCanvasId === "chartMeses") chartMesesInst = newChart;
  else chartDemoraMesesInst = newChart;
}

// =========================================================================
// MODO OSCURO (DARK MODE)
// =========================================================================

function updateThemeButtonUI() {
  const btn = document.getElementById("btnToggleTheme");
  if (!btn) return;
  const isDark = (currentTheme === "dark");
  btn.innerHTML = isDark
    ? '<i class="fa-solid fa-sun" id="themeIcon"></i> <span id="themeLabel">Modo Claro</span>'
    : '<i class="fa-solid fa-moon" id="themeIcon"></i> <span id="themeLabel">Modo Oscuro</span>';
  btn.title = isDark ? "Cambiar a Modo Claro (Alt+D)" : "Cambiar a Modo Oscuro (Alt+D)";
}

function initTheme() {
  const saved = localStorage.getItem("agendaweb_theme") || "light";
  currentTheme = saved;
  document.body.classList.toggle("dark-theme", saved === "dark");
  updateThemeButtonUI();
}

function toggleTheme() {
  currentTheme = currentTheme === "dark" ? "light" : "dark";
  try {
    localStorage.setItem("agendaweb_theme", currentTheme);
  } catch (e) { }
  document.body.classList.toggle("dark-theme", currentTheme === "dark");
  updateThemeButtonUI();
  renderCurrentDataState();
}

// =========================================================================
// IMPRESIÓN Y REPORTE EJECUTIVO PDF
// =========================================================================

function printExecutiveReport() {
  window.print();
}

// =========================================================================
// NAVEGACIÓN Y TECLAS RÁPIDAS GLOBALES
// =========================================================================

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeFeedbackModal();
    closeConfigModal();
    closeProductivityModal();
    closeDashboardModal();
    closeAllMultiSelects();
    const popover = document.getElementById("columnPickerPopover");
    if (popover) popover.classList.remove("open");
    return;
  }

  // Alt+D -> Alternar Modo Oscuro
  if (e.altKey && (e.key === "d" || e.key === "D")) {
    e.preventDefault();
    toggleTheme();
    return;
  }

  // Alt+P o Alt+L -> Abrir Marco Legal y Funciones
  if (e.altKey && (e.key === "p" || e.key === "P" || e.key === "l" || e.key === "L")) {
    e.preventDefault();
    openLegalHelpModal();
    return;
  }

  // Alt+B -> Abrir Dashboard de Gestión
  if (e.altKey && (e.key === "b" || e.key === "B")) {
    e.preventDefault();
    openDashboardModal();
    return;
  }
});

// Manejo optimizado de cambio de pestana en el navegador
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    const viewDash = document.getElementById("viewDashboardAnalytics");
    if (viewDash && viewDash.style.display !== "none" && viewDash.classList.contains("active-view")) {
      setTimeout(() => {
        resizeActiveDashboardCharts();
      }, 150);
    }
  }
});

// =========================================================================
// MÓDULO DE HISTORIAS AUDITADAS Y BITÁCORA DE GESTIÓN (AGRUPADO POR ID CITA)
// =========================================================================

var auditadasFilters = {
  tab: "todas", // 'todas' | 'cerradas' | 'progreso'
  search: "",
  auditor: "todos",
  estado_audit: "todos",
  estado_phc: "todos",
  sede: "todos"
};
var currentAuditadasPage = 1;
var auditadasPageSize = 25;
var auditadasSort = { col: "fecha_cita", asc: false }; // Ordenar por fecha de cita descendente (más recientes al principio)
var cachedAuditadasFiltered = [];

function setAuditadasTab(tabKey) {
  auditadasFilters.tab = tabKey || "todas";
  
  ["todas", "cerradas", "progreso"].forEach(t => {
    const btn = document.getElementById(`tabAudit_${t}`);
    if (btn) {
      if (t === auditadasFilters.tab) {
        btn.classList.add("active");
        btn.setAttribute("aria-selected", "true");
      } else {
        btn.classList.remove("active");
        btn.setAttribute("aria-selected", "false");
      }
    }
  });

  currentAuditadasPage = 1;
  renderAuditadasModule();
}

function getAppointmentTimestamp(fecha, hora) {
  if (!fecha) return 0;
  const fStr = String(fecha).trim();
  const hStr = String(hora || "").trim();
  
  let y = 0, m = 0, d = 0;
  if (fStr.includes("-")) {
    const p = fStr.split("-");
    if (p[0].length === 4) {
      y = parseInt(p[0], 10);
      m = parseInt(p[1], 10) - 1;
      d = parseInt(p[2].substring(0, 2), 10);
    }
  } else if (fStr.includes("/")) {
    const p = fStr.split("/");
    if (p.length === 3) {
      if (p[2].length === 4) {
        y = parseInt(p[2], 10);
        m = parseInt(p[1], 10) - 1;
        d = parseInt(p[0], 10);
      } else if (p[0].length === 4) {
        y = parseInt(p[0], 10);
        m = parseInt(p[1], 10) - 1;
        d = parseInt(p[2], 10);
      }
    }
  }
  
  let hr = 0, min = 0, sec = 0;
  if (hStr) {
    const hp = hStr.split(":");
    hr = parseInt(hp[0], 10) || 0;
    min = parseInt(hp[1], 10) || 0;
    sec = parseInt(hp[2], 10) || 0;
  } else if (fStr.includes(" ") || fStr.includes("T")) {
    const timePart = fStr.split(/[ T]/)[1] || "";
    if (timePart) {
      const hp = timePart.split(":");
      hr = parseInt(hp[0], 10) || 0;
      min = parseInt(hp[1], 10) || 0;
      sec = parseInt(hp[2], 10) || 0;
    }
  }
  
  if (y > 0) {
    return new Date(y, m, d, hr, min, sec).getTime();
  }
  const parsed = Date.parse(fStr);
  return isNaN(parsed) ? 0 : parsed;
}

function getCompiledAuditadasList() {
  const store = localFeedbackStore || {};
  const apptLookup = (rawDashboardData && rawDashboardData.detalle_pendientes) ? getOrBuildApptLookup(rawDashboardData) : {};
  const groupsMap = new Map();

  for (const [cid, r] of Object.entries(store)) {
    if (!r) continue;
    const strCid = String(cid).trim();
    if (strCid.startsWith("test_") || strCid.startsWith("TEST_")) continue;
    const aud = String(r.auditor || "").trim();
    if (aud === "Test Runner" || aud.toLowerCase().includes("prueba")) continue;

    const normCid = strCid;
    const appt = apptLookup[normCid] || getCitaFromActiveMap(normCid) || null;

    let group = groupsMap.get(normCid);
    if (!group) {
      const fCita = r.fecha_cita || (appt ? (appt.fecha || appt.fecha_cita) : "") || "";
      const hCita = r.hora_cita || (appt ? appt.hora : "") || "";
      group = {
        id_cita: normCid,
        fecha_cita: fCita,
        hora_cita: hCita,
        dt_cita: getAppointmentTimestamp(fCita, hCita),
        sede: normalizeSedeName(r.sede || (appt ? appt.sede : "") || "") || "Sin Sede",
        paciente: (appt && appt.paciente) ? appt.paciente : (r.paciente || "Paciente Registrado"),
        doc: (appt && appt.doc) ? appt.doc : (r.doc || "CC"),
        identificacion: (appt && appt.identificacion) ? appt.identificacion : (r.identificacion || r.id_profesional || ""),
        nombre_profesional: r.nombre_profesional || (appt ? appt.profesional : "") || "Sin Profesional",
        id_profesional: r.id_profesional || (appt ? appt.cedula_profesional : "") || "",
        programa: r.programa || (appt ? appt.programa : "") || "Sin Programa",
        auditorias: []
      };
      groupsMap.set(normCid, group);
    }

    // Agregar auditoría actual
    const currentAudit = {
      auditor: aud || "Sin Auditor",
      cedula_auditor: r.cedula_auditor || "",
      fecha_gestion: r.fecha_gestion || "",
      estado: r.estado || "Sin Auditar",
      nota_aclaratoria: r.nota_aclaratoria || r.estado || "",
      estado_phc: r.estado_phc || (appt ? appt.estado_phc : "") || "",
      observacion: r.observacion || "",
      is_latest: true
    };

    // Agregar auditorías del historial previo
    const histAudits = (Array.isArray(r.historial) ? r.historial : []).map(h => ({
      auditor: String(h.auditor || "").trim() || "Auditor Previo",
      cedula_auditor: h.cedula_auditor || "",
      fecha_gestion: h.fecha_gestion || "",
      estado: h.estado || "Auditoría Previa",
      nota_aclaratoria: h.nota_aclaratoria || "",
      estado_phc: h.estado_phc || "",
      observacion: h.observacion || "",
      is_latest: false
    }));

    // Combinar y deduplicar auditorías para este ID Cita
    const allForCita = [currentAudit, ...histAudits];
    allForCita.forEach(a => {
      const exists = group.auditorias.some(ex => 
        ex.fecha_gestion === a.fecha_gestion && 
        ex.auditor === a.auditor && 
        ex.estado === a.estado
      );
      if (!exists) {
        group.auditorias.push(a);
      }
    });
  }

  // Finalizar cada grupo calculando su estado consolidado más reciente
  const result = [];
  for (const group of groupsMap.values()) {
    // Ordenar auditorías del grupo: más reciente primero
    group.auditorias.sort((a, b) => {
      const tA = parseAuditDate(a.fecha_gestion);
      const tB = parseAuditDate(b.fecha_gestion);
      return tB - tA;
    });

    const latest = group.auditorias[0] || {};
    group.latest_audit = latest;
    group.estado = latest.estado || "Sin Auditar";
    group.estado_phc = latest.estado_phc || "";
    group.auditor = latest.auditor || "Sin Auditor";
    group.fecha_gestion = latest.fecha_gestion || "";
    group.observacion = latest.observacion || "";
    group.nota_aclaratoria = latest.nota_aclaratoria || "";
    group.is_cerrada = isResolvedAuditState(group.estado, group.estado_phc);
    if (!group.is_cerrada) {
      const cfEst = getCierreForzadoEstado({
        estado_fb: group.estado,
        estado_phc: group.estado_phc,
        fecha: group.fecha_cita,
        profesional: group.nombre_profesional,
        cedula_profesional: group.id_profesional
      }, userActivoMap);
      if (cfEst) {
        group.estado_phc = cfEst;
        latest.estado_phc = cfEst;
        group.is_cerrada = true;
        group.cierre_forzado = true;
      }
    }
    group.total_auditorias = group.auditorias.length;

    result.push(group);
  }

  return result;
}

function populateAuditadasSelects(allGroups) {
  const selAuditor = document.getElementById("filtroAuditor");
  const selEstado = document.getElementById("filtroEstadoAudit");
  const selPhc = document.getElementById("filtroEstadoPHC");
  const selSede = document.getElementById("filtroSedeAudit");

  if (!selAuditor || selAuditor.dataset.populated === "true") return;

  const setAuditors = new Set();
  const setEstados = new Set();
  const setPhc = new Set();
  const setSedes = new Set();

  allGroups.forEach(it => {
    it.auditorias.forEach(a => {
      if (a.auditor && a.auditor !== "Sin Auditor") setAuditors.add(a.auditor);
      if (a.estado) setEstados.add(a.estado);
      if (a.estado_phc) setPhc.add(a.estado_phc);
    });
    if (it.sede && it.sede !== "Sin Sede") setSedes.add(it.sede);
  });

  const fillSelect = (selectEl, setVals, defaultLabel) => {
    if (!selectEl) return;
    const curVal = selectEl.value;
    const sorted = Array.from(setVals).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
    selectEl.innerHTML = `<option value="todos">${defaultLabel}: Todos</option>` +
      sorted.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("");
    if (curVal && sorted.includes(curVal)) selectEl.value = curVal;
  };

  fillSelect(selAuditor, setAuditors, "Auditor");
  fillSelect(selEstado, setEstados, "Estado Auditoría");
  fillSelect(selPhc, setPhc, "Estado PHC");
  fillSelect(selSede, setSedes, "Sede");

  selAuditor.dataset.populated = "true";
}

function renderAuditadasModule() {
  const allGroups = getCompiledAuditadasList();
  populateAuditadasSelects(allGroups);

  const term = removeAccents((auditadasFilters.search || "").trim().toLowerCase());
  const fAud = auditadasFilters.auditor;
  const fEst = auditadasFilters.estado_audit;
  const fPhc = auditadasFilters.estado_phc;
  const fSed = auditadasFilters.sede;
  const currentTab = auditadasFilters.tab || "todas";

  // 1. Filtrado base (búsqueda y filtros dropdown)
  const baseFiltered = allGroups.filter(it => {
    if (fSed !== "todos" && it.sede !== fSed) return false;

    // Filtros de auditor y estado: match si la auditoría más reciente o alguna del bloque coincide
    if (fAud !== "todos") {
      const matchAud = it.auditorias.some(a => a.auditor === fAud);
      if (!matchAud) return false;
    }
    if (fEst !== "todos") {
      const matchEst = it.auditorias.some(a => a.estado === fEst);
      if (!matchEst) return false;
    }
    if (fPhc !== "todos") {
      const matchPhc = it.auditorias.some(a => a.estado_phc === fPhc);
      if (!matchPhc) return false;
    }

    if (term) {
      const match =
        it.id_cita.includes(term) ||
        removeAccents(it.paciente.toLowerCase()).includes(term) ||
        it.identificacion.includes(term) ||
        removeAccents(it.nombre_profesional.toLowerCase()).includes(term) ||
        removeAccents(it.sede.toLowerCase()).includes(term) ||
        removeAccents(it.programa.toLowerCase()).includes(term) ||
        it.auditorias.some(a => 
          removeAccents(a.auditor.toLowerCase()).includes(term) ||
          removeAccents((a.observacion || "").toLowerCase()).includes(term) ||
          removeAccents((a.nota_aclaratoria || "").toLowerCase()).includes(term) ||
          removeAccents(a.estado.toLowerCase()).includes(term)
        );
      if (!match) return false;
    }
    return true;
  });

  // 2. Conteo dinámico para las pestañas agrupadoras
  let cerradasCount = 0;
  let progresoCount = 0;
  let totalGestiones = 0;
  const auditoresSet = new Set();

  baseFiltered.forEach(it => {
    totalGestiones += it.total_auditorias;
    if (it.is_cerrada) {
      cerradasCount++;
    } else {
      progresoCount++;
    }
    it.auditorias.forEach(a => {
      if (a.auditor && a.auditor !== "Sin Auditor") auditoresSet.add(a.auditor);
    });
  });

  const totalCitas = baseFiltered.length;
  const pctCerr = totalCitas > 0 ? (Math.round((cerradasCount / totalCitas) * 1000) / 10) : 0;

  // Actualizar valores numéricos de las pestañas
  const kpiTot = document.getElementById("kpiAudTotal");
  const kpiTotSub = document.getElementById("kpiAudTotalSub");
  const kpiCerr = document.getElementById("kpiAudCerradas");
  const kpiCerrSub = document.getElementById("kpiAudCerradasSub");
  const kpiProg = document.getElementById("kpiAudEnProgreso");
  const kpiProgSub = document.getElementById("kpiAudEnProgresoSub");
  const kpiAuds = document.getElementById("kpiAudAuditores");
  const kpiAudsSub = document.getElementById("kpiAudAuditoresSub");

  if (kpiTot) kpiTot.textContent = totalCitas.toLocaleString('es-CO');
  if (kpiTotSub) kpiTotSub.textContent = `${totalGestiones.toLocaleString('es-CO')} auditorías`;

  if (kpiCerr) kpiCerr.textContent = cerradasCount.toLocaleString('es-CO');
  if (kpiCerrSub) kpiCerrSub.textContent = `${pctCerr}% de resolución`;

  if (kpiProg) kpiProg.textContent = progresoCount.toLocaleString('es-CO');
  if (kpiProgSub) kpiProgSub.textContent = `Pendientes por cierre final`;

  if (kpiAuds) kpiAuds.textContent = auditoresSet.size.toLocaleString('es-CO');
  if (kpiAudsSub) kpiAudsSub.textContent = `${auditoresSet.size} profesionales`;

  // 3. Filtrar según la pestaña activa
  let filtered = baseFiltered;
  if (currentTab === "cerradas") {
    filtered = baseFiltered.filter(it => it.is_cerrada);
  } else if (currentTab === "progreso") {
    filtered = baseFiltered.filter(it => !it.is_cerrada);
  }

  // 4. Ordenamiento (por defecto fecha_cita DESC = más recientes al principio)
  const col = auditadasSort.col || "fecha_cita";
  const asc = auditadasSort.asc ? 1 : -1;

  filtered.sort((a, b) => {
    if (col === "fecha_cita") {
      const tA = a.dt_cita || 0;
      const tB = b.dt_cita || 0;
      return (tA - tB) * asc;
    }
    if (col === "fecha_gestion") {
      const tA = parseAuditDate(a.fecha_gestion);
      const tB = parseAuditDate(b.fecha_gestion);
      return (tA - tB) * asc;
    }
    const valA = String(a[col] || (a.latest_audit && a.latest_audit[col]) || "").toLowerCase();
    const valB = String(b[col] || (b.latest_audit && b.latest_audit[col]) || "").toLowerCase();
    return valA.localeCompare(valB, 'es', { numeric: true }) * asc;
  });

  cachedAuditadasFiltered = filtered;

  // Actualizar badge de total
  const badgeTotal = document.getElementById("badgeAuditadasTotal");
  if (badgeTotal) {
    const totalAudiEnVista = filtered.reduce((acc, it) => acc + it.total_auditorias, 0);
    badgeTotal.textContent = `${filtered.length.toLocaleString('es-CO')} citas (${totalAudiEnVista.toLocaleString('es-CO')} auditorías)`;
  }

  renderAuditadasTablePage();
}

function renderAuditadasTablePage() {
  const tbody = document.getElementById("tbodyAuditadas");
  if (!tbody) return;

  const total = cachedAuditadasFiltered.length;
  if (total === 0) {
    tbody.innerHTML = '<tr><td colspan="12" style="text-align: center; padding: 36px; color: var(--text-muted);"><i class="fa-solid fa-folder-open" style="font-size: 26px; margin-bottom: 8px; display: block; color: #94a3b8;"></i>No se encontraron auditorías que coincidan con la pestaña y filtros aplicados.</td></tr>';
    renderAuditadasPagination(0, 0, 0);
    return;
  }

  const totalPages = Math.ceil(total / auditadasPageSize);
  if (currentAuditadasPage > totalPages) currentAuditadasPage = totalPages;
  if (currentAuditadasPage < 1) currentAuditadasPage = 1;

  const startIdx = (currentAuditadasPage - 1) * auditadasPageSize;
  const endIdx = Math.min(startIdx + auditadasPageSize, total);
  const pageItems = cachedAuditadasFiltered.slice(startIdx, endIdx);

  let rowsHtml = "";

  pageItems.forEach(it => {
    const latest = it.latest_audit || {};
    const isCerrada = it.is_cerrada;
    const phcLow = (latest.estado_phc || "").toLowerCase();
    
    let badgeClass = "badge-audit-cerrada";
    if (!isCerrada) {
      if (phcLow.includes("progreso") || (latest.estado || "").toLowerCase().includes("progreso")) {
        badgeClass = "badge-audit-progreso";
      } else {
        badgeClass = "badge-audit-inasistencia";
      }
    } else if (phcLow.includes("error")) {
      badgeClass = "badge-audit-error";
    }

    const totalAud = it.auditorias.length;
    const hasMultiple = totalAud > 1;
    const groupBadge = hasMultiple
      ? `<span class="badge-audit-count" onclick="toggleAuditGroup('${it.id_cita}')" title="Esta cita tiene ${totalAud} auditorías registradas en este bloque. Clic para contraer/desplegar."><i class="fa-solid fa-layer-group"></i> ${totalAud} rev <i class="fa-solid fa-chevron-down" id="chevronAudit_${it.id_cita}" style="font-size: 8px; margin-left: 2px;"></i></span>`
      : "";

    const fechaFmt = it.fecha_cita ? `${it.fecha_cita} ${it.hora_cita || ""}`.trim() : "—";
    const fechaGestFmt = latest.fecha_gestion ? latest.fecha_gestion.replace("T", " ").substring(0, 16) : "—";
    const obsTxt = (latest.observacion || latest.nota_aclaratoria || "—").trim();
    const obsShort = obsTxt.length > 55 ? `${obsTxt.substring(0, 52)}...` : obsTxt;

    // Columna de Acción: Si está cerrada, NO permitir auditar nuevamente
    let actionHtml = "";
    if (isCerrada) {
      const lockLabel = it.cierre_forzado ? "Cierre forzado" : "Cerrada";
      const lockTitle = it.cierre_forzado
        ? `${it.estado_phc || 'Cierre forzado'}. Historia cerrada administrativamente; no permite nuevas auditorías.`
        : "Historia cerrada y finalizada en PHC. No permite nuevas auditorías.";
      actionHtml = `
        <div style="display: flex; gap: 4px; align-items: center; justify-content: center;">
          <span class="badge-audit-locked" title="${escapeHtml(lockTitle)}" ${it.cierre_forzado ? 'style="background:#f3e8ff; color:#6d28d9; border-color:#ddd6fe;"' : ''}>
            <i class="fa-solid ${it.cierre_forzado ? 'fa-ban' : 'fa-lock'}"></i> ${lockLabel}
          </span>
          <button type="button" class="btn-action-view" onclick="openBitacoraModal('${it.id_cita}')" title="Ver bitácora e historial de auditoría">
            <i class="fa-solid fa-clock-rotate-left"></i>
          </button>
        </div>`;
    } else {
      actionHtml = `
        <button type="button" class="btn-action-audit" onclick="openFeedbackModal('${it.id_cita}')" title="Auditar o complementar auditoría de esta historia" style="padding: 3px 8px; font-size: 11px; border-radius: 4px; border: 1px solid #0284c7; background: #e0f2fe; color: #0284c7; cursor: pointer; font-weight: 600;">
          <i class="fa-solid fa-pen-to-square"></i> Auditar
        </button>`;
    }

    // Fila Principal (Auditoría más reciente del bloque)
    rowsHtml += `<tr class="audit-row-parent ${hasMultiple ? 'has-children' : ''}">
      <td style="font-family: monospace; font-weight: 700; white-space: nowrap;">
        <span style="color: var(--pbi-blue); font-size: 10px;">${it.id_cita}</span>
        <button type="button" class="btn-copy-id" onclick="copyIdToClipboard('${it.id_cita}')" title="Copiar ID de Cita" style="background: none; border: none; cursor: pointer; color: var(--text-muted); font-size: 10px; margin-left: 2px;"><i class="fa-regular fa-copy"></i></button>
        ${groupBadge}
      </td>
      <td style="white-space: nowrap; font-weight: 600;">${fechaFmt}</td>
      <td style="font-weight: 600;">${escapeHtml(it.sede)}</td>
      <td>
        <div style="font-weight: 600;">${escapeHtml(it.paciente)}</div>
        <div style="font-size: 9.5px; color: var(--text-muted);">${escapeHtml(it.doc)}: ${escapeHtml(it.identificacion)}</div>
      </td>
      <td>
        <div>${escapeHtml(it.nombre_profesional)}</div>
      </td>
      <td style="font-size: 10px;">${escapeHtml(it.programa)}</td>
      <td style="font-weight: 600; color: #4338ca;">
        <i class="fa-solid fa-user-check" style="font-size: 10px; margin-right: 3px;"></i>${escapeHtml(latest.auditor || "Sin Auditor")}
      </td>
      <td style="white-space: nowrap; font-size: 11px; color: var(--text-muted);">${fechaGestFmt}</td>
      <td><span class="${badgeClass}">${escapeHtml(latest.estado || "Sin Auditar")}</span></td>
      <td><span class="badge-subtle" style="font-size: 10.5px;">${escapeHtml(latest.estado_phc || "—")}</span></td>
      <td title="${escapeHtml(obsTxt)}" style="max-width: 220px; font-size: 11px;">${escapeHtml(obsShort)}</td>
      <td style="text-align: center; white-space: nowrap;">${actionHtml}</td>
    </tr>`;

    // Sub-filas en el mismo bloque para citas con múltiples auditorías (revisiones previas)
    if (hasMultiple) {
      const prevAudits = it.auditorias.slice(1);
      prevAudits.forEach((prev, pIdx) => {
        const prevPhcLow = (prev.estado_phc || "").toLowerCase();
        let prevBadgeClass = "badge-audit-cerrada";
        if (!isResolvedAuditState(prev.estado, prev.estado_phc)) {
          if (prevPhcLow.includes("progreso") || (prev.estado || "").toLowerCase().includes("progreso")) {
            prevBadgeClass = "badge-audit-progreso";
          } else {
            prevBadgeClass = "badge-audit-inasistencia";
          }
        }

        const prevFechaGest = prev.fecha_gestion ? prev.fecha_gestion.replace("T", " ").substring(0, 16) : "—";
        const prevObs = (prev.observacion || prev.nota_aclaratoria || "—").trim();
        const prevObsShort = prevObs.length > 55 ? `${prevObs.substring(0, 52)}...` : prevObs;

        rowsHtml += `<tr class="audit-row-child row-child-${it.id_cita}">
          <td colspan="6" style="padding-left: 26px; font-size: 11px; color: var(--text-muted); background: rgba(2, 132, 199, 0.02);">
            <span style="display: inline-flex; align-items: center; gap: 6px;">
              <i class="fa-solid fa-arrow-turn-up" style="transform: rotate(90deg); color: #0284c7; font-size: 10px;"></i>
              <strong style="color: #0369a1;">Revisión Anterior #${totalAud - 1 - pIdx}</strong>
              <span style="font-size: 10px; color: #64748b;">(Misma cita #${it.id_cita})</span>
            </span>
          </td>
          <td style="font-size: 11px; font-weight: 600; color: #475569; background: rgba(2, 132, 199, 0.02);">
            <i class="fa-solid fa-user" style="font-size: 9px; margin-right: 3px; color: #94a3b8;"></i>${escapeHtml(prev.auditor)}
          </td>
          <td style="white-space: nowrap; font-size: 11px; color: var(--text-muted); background: rgba(2, 132, 199, 0.02);">${prevFechaGest}</td>
          <td style="background: rgba(2, 132, 199, 0.02);"><span class="${prevBadgeClass}">${escapeHtml(prev.estado)}</span></td>
          <td style="background: rgba(2, 132, 199, 0.02);"><span class="badge-subtle" style="font-size: 10.5px;">${escapeHtml(prev.estado_phc || "—")}</span></td>
          <td title="${escapeHtml(prevObs)}" style="max-width: 220px; font-size: 11px; background: rgba(2, 132, 199, 0.02);">${escapeHtml(prevObsShort)}</td>
          <td style="text-align: center; background: rgba(2, 132, 199, 0.02);">
            <span class="badge-audit-prev"><i class="fa-solid fa-clock-rotate-left"></i> Histórica</span>
          </td>
        </tr>`;
      });
    }
  });

  tbody.innerHTML = rowsHtml;
  renderAuditadasPagination(startIdx + 1, endIdx, total);
}

function toggleAuditGroup(idCita) {
  const rows = document.querySelectorAll(`.row-child-${idCita}`);
  const chevron = document.getElementById(`chevronAudit_${idCita}`);
  if (!rows || rows.length === 0) return;

  let isHidden = false;
  rows.forEach(r => {
    if (r.style.display === "none") {
      r.style.display = "";
      isHidden = false;
    } else {
      r.style.display = "none";
      isHidden = true;
    }
  });
  if (chevron) {
    chevron.className = isHidden ? "fa-solid fa-chevron-right" : "fa-solid fa-chevron-down";
  }
}

function renderAuditadasPagination(start, end, total) {
  const lblInfo = document.getElementById("lblInfoAuditadas");
  const pagDiv = document.getElementById("paginadorAuditadas");
  if (!lblInfo || !pagDiv) return;

  if (total === 0) {
    lblInfo.textContent = "Mostrando 0 de 0 citas auditadas";
    pagDiv.innerHTML = "";
    return;
  }

  lblInfo.textContent = `Mostrando ${start.toLocaleString('es-CO')} - ${end.toLocaleString('es-CO')} de ${total.toLocaleString('es-CO')} citas auditadas`;

  const totalPages = Math.ceil(total / auditadasPageSize);
  let pagHtml = "";

  pagHtml += `<button type="button" class="pagination-btn" onclick="gotoAuditadasPage(1)" ${currentAuditadasPage === 1 ? "disabled" : ""} title="Primera página"><i class="fa-solid fa-angles-left"></i></button>`;
  pagHtml += `<button type="button" class="pagination-btn" onclick="gotoAuditadasPage(${currentAuditadasPage - 1})" ${currentAuditadasPage === 1 ? "disabled" : ""} title="Página anterior"><i class="fa-solid fa-angle-left"></i></button>`;

  pagHtml += `<span style="font-size: 11px; margin: 0 6px; color: var(--text-dark);">Página <strong>${currentAuditadasPage}</strong> de <strong>${totalPages}</strong></span>`;

  pagHtml += `<button type="button" class="pagination-btn" onclick="gotoAuditadasPage(${currentAuditadasPage + 1})" ${currentAuditadasPage === totalPages ? "disabled" : ""} title="Página siguiente"><i class="fa-solid fa-angle-right"></i></button>`;
  pagHtml += `<button type="button" class="pagination-btn" onclick="gotoAuditadasPage(${totalPages})" ${currentAuditadasPage === totalPages ? "disabled" : ""} title="Última página"><i class="fa-solid fa-angles-right"></i></button>`;

  pagDiv.innerHTML = pagHtml;
}

function gotoAuditadasPage(pageNum) {
  currentAuditadasPage = pageNum;
  renderAuditadasTablePage();
}

function onAuditadasPageSizeChange(val) {
  auditadasPageSize = parseInt(val, 10) || 25;
  currentAuditadasPage = 1;
  renderAuditadasTablePage();
}

function onSearchAuditadasInput() {
  const input = document.getElementById("searchAuditadas");
  auditadasFilters.search = input ? input.value : "";
  currentAuditadasPage = 1;
  renderAuditadasModule();
}

function onFiltroAuditadasChange() {
  const selAud = document.getElementById("filtroAuditor");
  const selEst = document.getElementById("filtroEstadoAudit");
  const selPhc = document.getElementById("filtroEstadoPHC");
  const selSed = document.getElementById("filtroSedeAudit");

  auditadasFilters.auditor = selAud ? selAud.value : "todos";
  auditadasFilters.estado_audit = selEst ? selEst.value : "todos";
  auditadasFilters.estado_phc = selPhc ? selPhc.value : "todos";
  auditadasFilters.sede = selSed ? selSed.value : "todos";

  currentAuditadasPage = 1;
  renderAuditadasModule();
}

function resetFiltrosAuditadas() {
  auditadasFilters = {
    tab: "todas",
    search: "",
    auditor: "todos",
    estado_audit: "todos",
    estado_phc: "todos",
    sede: "todos"
  };

  const inp = document.getElementById("searchAuditadas");
  const selAud = document.getElementById("filtroAuditor");
  const selEst = document.getElementById("filtroEstadoAudit");
  const selPhc = document.getElementById("filtroEstadoPHC");
  const selSed = document.getElementById("filtroSedeAudit");

  if (inp) inp.value = "";
  if (selAud) selAud.value = "todos";
  if (selEst) selEst.value = "todos";
  if (selPhc) selPhc.value = "todos";
  if (selSed) selSed.value = "todos";

  ["todas", "cerradas", "progreso"].forEach(t => {
    const btn = document.getElementById(`tabAudit_${t}`);
    if (btn) {
      if (t === "todas") {
        btn.classList.add("active");
        btn.setAttribute("aria-selected", "true");
      } else {
        btn.classList.remove("active");
        btn.setAttribute("aria-selected", "false");
      }
    }
  });

  currentAuditadasPage = 1;
  renderAuditadasModule();
}

function sortAuditadasBy(col) {
  if (auditadasSort.col === col) {
    auditadasSort.asc = !auditadasSort.asc;
  } else {
    auditadasSort.col = col;
    // Si es fecha_cita o fecha_gestion, el primer clic ordena descendente (más recientes al principio)
    auditadasSort.asc = (col === "fecha_cita" || col === "fecha_gestion") ? false : true;
  }

  // Actualizar iconos de ordenamiento en el encabezado
  ["id_cita", "fecha_cita", "sede", "paciente", "nombre_profesional", "programa", "auditor", "fecha_gestion", "estado", "estado_phc"].forEach(c => {
    const icon = document.getElementById(`sortAud_${c}`);
    if (icon) {
      if (c === col) {
        icon.className = `fa-solid ${auditadasSort.asc ? "fa-sort-up" : "fa-sort-down"}`;
        icon.style.color = "#0284c7";
      } else {
        icon.className = "fa-solid fa-sort";
        icon.style.color = "";
      }
    }
  });

  renderAuditadasModule();
}

function openBitacoraModal(idCita) {
  const strId = String(idCita).trim();
  const fb = localFeedbackStore && localFeedbackStore[strId];
  if (!fb) return;

  const modal = document.getElementById("modalHistorialAuditoria");
  const lblId = document.getElementById("bitacoraCitaId");
  const body = document.getElementById("bitacoraBody");
  if (!modal || !body) return;

  if (lblId) lblId.textContent = `#${strId}`;

  const historial = Array.isArray(fb.historial) ? fb.historial : [];
  let html = `<div style="margin-bottom: 14px; font-size: 12px; color: var(--text-muted); background: var(--bg-main); padding: 8px 12px; border-radius: 6px;">
    <strong>Sede:</strong> ${escapeHtml(fb.sede || "—")} | 
    <strong>Profesional:</strong> ${escapeHtml(fb.nombre_profesional || "—")} | 
    <strong>Fecha Cita:</strong> ${escapeHtml(fb.fecha_cita || "—")} ${escapeHtml(fb.hora_cita || "")}
  </div>`;

  html += `<div class="bitacora-timeline">`;

  // 1. Estado Actual (Más reciente)
  const isCerrada = isResolvedAuditState(fb.estado, fb.estado_phc);
  html += `
    <div class="bitacora-node">
      <div class="bitacora-node-dot" style="${isCerrada ? 'background-color: #10b981; box-shadow: 0 0 0 2px #10b981;' : ''}"></div>
      <div class="bitacora-card" style="border-left: 3px solid ${isCerrada ? '#10b981' : '#0284c7'};">
        <div class="bitacora-card-header">
          <span class="bitacora-card-title">
            <span class="${isCerrada ? 'badge-audit-cerrada' : 'badge-audit-progreso'}" style="margin-right: 6px;">Estado Actual</span> 
            ${escapeHtml(fb.estado || "Auditada")}
          </span>
          <span class="bitacora-card-time"><i class="fa-regular fa-clock"></i> ${escapeHtml(fb.fecha_gestion || "Fecha no registrada")}</span>
        </div>
        <div style="font-size: 11.5px; color: #4338ca; font-weight: 600; margin-bottom: 4px;">
          <i class="fa-solid fa-user-check"></i> Auditor: ${escapeHtml(fb.auditor || "Sin nombre")} ${fb.cedula_auditor ? `(${fb.cedula_auditor})` : ""}
        </div>
        <div style="font-size: 11.5px; margin-bottom: 4px;">
          <strong>Estado PHC:</strong> <span class="badge-subtle">${escapeHtml(fb.estado_phc || "—")}</span>
        </div>
        ${fb.nota_aclaratoria ? `<div style="font-size: 11px; margin-bottom: 2px;"><strong>Nota aclaratoria:</strong> ${escapeHtml(fb.nota_aclaratoria)}</div>` : ""}
        ${fb.observacion ? `<div style="font-size: 11px; color: var(--text-muted);"><strong>Observación:</strong> ${escapeHtml(fb.observacion)}</div>` : ""}
      </div>
    </div>`;

  // 2. Historial de revisiones previas (de más reciente a más antigua)
  if (historial.length > 0) {
    const revs = [...historial].reverse();
    revs.forEach((rev, idx) => {
      html += `
        <div class="bitacora-node is-prev">
          <div class="bitacora-node-dot"></div>
          <div class="bitacora-card" style="border-left: 3px solid #94a3b8; opacity: 0.95;">
            <div class="bitacora-card-header">
              <span class="bitacora-card-title"><span class="badge-subtle" style="margin-right: 6px;">Revisión Previa #${historial.length - idx}</span> ${escapeHtml(rev.estado || "Auditoría")}</span>
              <span class="bitacora-card-time"><i class="fa-regular fa-clock"></i> ${escapeHtml(rev.fecha_gestion || "—")}</span>
            </div>
            <div style="font-size: 11.5px; color: #475569; font-weight: 600; margin-bottom: 4px;">
              <i class="fa-solid fa-user"></i> Auditor: ${escapeHtml(rev.auditor || "—")}
            </div>
            <div style="font-size: 11.5px; margin-bottom: 4px;">
              <strong>Estado PHC:</strong> <span class="badge-subtle">${escapeHtml(rev.estado_phc || "—")}</span>
            </div>
            ${rev.nota_aclaratoria ? `<div style="font-size: 11px; margin-bottom: 2px;"><strong>Nota:</strong> ${escapeHtml(rev.nota_aclaratoria)}</div>` : ""}
            ${rev.observacion ? `<div style="font-size: 11px; color: var(--text-muted);"><strong>Observación:</strong> ${escapeHtml(rev.observacion)}</div>` : ""}
          </div>
        </div>`;
    });
  }

  html += `</div>`;
  body.innerHTML = html;
  modal.style.display = "flex";
}

function closeBitacoraModal() {
  const modal = document.getElementById("modalHistorialAuditoria");
  if (modal) modal.style.display = "none";
}

function exportarAuditadasExcel() {
  if (!cachedAuditadasFiltered || cachedAuditadasFiltered.length === 0) {
    alert("No hay citas auditadas para exportar.");
    return;
  }

  const headers = [
    "ID Cita",
    "Fecha Cita",
    "Hora Cita",
    "Sede",
    "Paciente",
    "Documento Paciente",
    "Profesional",
    "Cédula Profesional",
    "Programa",
    "Total Auditorías en Bloque",
    "Auditor Reciente",
    "Fecha Auditoría",
    "Estado Auditoría",
    "Estado PHC",
    "Nota Aclaratoria",
    "Observación",
    "Estado Consolidado"
  ];

  const rows = [];
  cachedAuditadasFiltered.forEach(it => {
    it.auditorias.forEach((a, aIdx) => {
      rows.push([
        it.id_cita,
        it.fecha_cita,
        it.hora_cita,
        it.sede,
        it.paciente,
        it.identificacion,
        it.nombre_profesional,
        it.id_profesional,
        it.programa,
        it.total_auditorias,
        a.auditor,
        a.fecha_gestion,
        a.estado,
        a.estado_phc,
        a.nota_aclaratoria,
        a.observacion,
        aIdx === 0 ? (it.is_cerrada ? "Cerrada / Resuelta" : "En Progreso") : "Revisión Previa"
      ]);
    });
  });

  const escapeCsv = (val) => {
    const s = String(val === null || val === undefined ? "" : val).replace(/"/g, '""');
    return `"${s}"`;
  };

  const csvContent = "\uFEFF" + [
    headers.map(escapeCsv).join(";"),
    ...rows.map(r => r.map(escapeCsv).join(";"))
  ].join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, "");
  const timeStr = String(now.getHours()).padStart(2, "0") + String(now.getMinutes()).padStart(2, "0");
  a.href = url;
  a.download = `historias_auditadas_bloques_${dateStr}_${timeStr}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
