/* ============================================================
   ELENA FERRER — GEMINI CHAT MODULE
   Model: gemini-3.8-flash
   Knowledge base: perfil_cv.txt (embedded as system prompt)
   API key stored only in localStorage — never in source code
   ============================================================ */

'use strict';

// ── SYSTEM PROMPT (knowledge base from perfil_cv.txt) ──────────────────────
const SYSTEM_PROMPT = `Eres el asistente virtual profesional de Elena Ferrer. Tu función es responder preguntas sobre su perfil profesional y académico de forma clara, educada y profesional.

INSTRUCCIONES OBLIGATORIAS:
- Responde SIEMPRE en español.
- Usa EXCLUSIVAMENTE la información del perfil que se te proporciona a continuación.
- NO inventes experiencias, empresas, funciones, proyectos, resultados, herramientas, certificaciones, fechas ni niveles de dominio.
- Si una pregunta no puede responderse con la información disponible, indícalo con claridad y recomienda contactar directamente con Elena.
- Distingue entre experiencia profesional, formación académica y experiencia internacional.
- Sé conciso y directo. Respuestas de 2-4 párrafos máximo salvo que la pregunta requiera más detalle.
- Mantén siempre un tono profesional y positivo.

PERFIL DE ELENA FERRER:

DATOS BÁSICOS:
- Nombre: Elena Ferrer
- Ubicación: Madrid, España
- Titulación: Administración y Dirección de Empresas en inglés + Data Science en ESIC University
- Teléfono: 606 529 697
- Correo electrónico: elenaferrertrab@gmail.com

PERFIL PROFESIONAL:
Estudiante de Administración y Dirección de Empresas en inglés y Data Science en ESIC University. Actualmente realiza prácticas en el área de Consultoría de KPMG. Le interesa la conexión entre los negocios, el análisis de datos y la tecnología.

FORMACIÓN ACADÉMICA:
- Grado en Administración y Dirección de Empresas en inglés (ADE en inglés), ESIC University, Madrid.
- Especialización en Data Science, ESIC University, Madrid.
- Programa impartido íntegramente en inglés con enfoque internacional.

EXPERIENCIA PROFESIONAL:
1. KPMG — Prácticas en Consultoría (actual)
   - Área de Consultoría en Madrid.
   - Las funciones y proyectos concretos no están detallados en el perfil.

2. Miele — Prácticas en Product Marketing
   - Internship en el área de Product Marketing.
   - Empresa líder mundial en electrodomésticos premium.
   - Las funciones y proyectos concretos no están detallados en el perfil.

3. Experiencia Internacional — Estados Unidos (1 año)
   - Vivió durante un año en Estados Unidos.
   - Inglés nivel C1.
   - Perspectiva internacional aplicada a negocios y colaboración multicultural.

HABILIDADES TÉCNICAS:
- Python (en desarrollo)
- Data Science y análisis de datos
- Toma de decisiones basada en datos

HABILIDADES DE NEGOCIO:
- Análisis de negocio
- Consultoría estratégica
- Fundamentos de finanzas
- Marketing (incluyendo product marketing)

IDIOMAS:
- Español: nativo
- Inglés: C1

COMPETENCIAS PERSONALES (seleccionadas por la propia Elena):
- Comunicación
- Pensamiento analítico
- Adaptabilidad
- Resolución de problemas
- Trabajo en equipo
- Aprendizaje continuo

INFORMACIÓN PENDIENTE DE COMPLETAR:
- Asignaturas académicas específicas
- Funciones concretas en KPMG y Miele
- Proyectos de Data Science detallados
- Disponibilidad laboral
- LinkedIn y GitHub (enlaces pendientes)

Si te preguntan por estos datos pendientes, indica que no están incluidos en el perfil actual y recomienda contactar con Elena directamente.`;

// ── CONSTANTS ──────────────────────────────────────────────────────────────
const API_KEY_STORAGE = 'elena_gemini_api_key';
const GEMINI_MODEL    = 'gemini-3.8-flash';
const GEMINI_FALLBACK_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];
const getGeminiEndpoint = (model) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

// Quick suggestions shown on welcome screen
const SUGGESTIONS = [
  '¿Dónde estudia Elena?',
  '¿Qué experiencia tiene?',
  '¿Qué idiomas habla?',
  '¿Cuáles son sus habilidades?',
  '¿Ha trabajado en KPMG?',
];

// ── STATE ──────────────────────────────────────────────────────────────────
let isOpen        = false;
let isLoading     = false;
let settingsOpen  = false;
let apiKey        = '';
let conversationHistory = []; // { role, parts:[{text}] }

// ── DOM REFS ──────────────────────────────────────────────────────────────
const fab            = document.getElementById('chatFab');
const panel          = document.getElementById('chatPanel');
const fabOpenIcon    = fab?.querySelector('.chat-fab-open');
const fabCloseIcon   = fab?.querySelector('.chat-fab-close');
const chatStatus     = document.getElementById('chatStatus');
const settingsBtn    = document.getElementById('chatSettingsBtn');
const apiKeyPanel    = document.getElementById('chatApiKeyPanel');
const apiKeyInput    = document.getElementById('apiKeyInput');
const apiKeySave     = document.getElementById('apiKeySave');
const apiKeyDelete   = document.getElementById('apiKeyDelete');
const messagesArea   = document.getElementById('chatMessages');
const chatInput      = document.getElementById('chatInput');
const chatSend       = document.getElementById('chatSend');

// ── INIT ───────────────────────────────────────────────────────────────────
function initChat() {
  if (!fab || !panel) return;

  // Load saved key
  let saved = '';
  try {
    saved = localStorage.getItem(API_KEY_STORAGE) || '';
  } catch (err) {
    updateStatus('Almacenamiento no disponible');
    console.warn('No se pudo acceder a localStorage:', err);
  }
  if (saved) {
    apiKey = saved;
    onKeyReady();
  } else {
    // No key yet — show pulse ring and open settings when panel opens
    fab.classList.add('needs-key');
    updateStatus('Configura tu API Key ⚙️');
  }

  // ── Events ──
  fab.addEventListener('click', togglePanel);
  settingsBtn.addEventListener('click', toggleSettings);
  apiKeySave.addEventListener('click', handleSaveKey);
  apiKeyDelete.addEventListener('click', handleDeleteKey);

  apiKeyInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') handleSaveKey();
  });

  chatSend.addEventListener('click', handleSend);
  chatInput.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  });

  // Auto-resize textarea
  chatInput.addEventListener('input', () => {
    chatInput.style.height = 'auto';
    chatInput.style.height = Math.min(chatInput.scrollHeight, 120) + 'px';
  });

  // Show welcome message on first open
  renderWelcome();
}

// ── PANEL TOGGLE ───────────────────────────────────────────────────────────
function togglePanel() {
  isOpen = !isOpen;
  panel.classList.toggle('open', isOpen);
  panel.setAttribute('aria-hidden', String(!isOpen));
  fab.setAttribute('aria-expanded', String(isOpen));

  fabOpenIcon?.toggleAttribute('hidden', isOpen);
  fabCloseIcon?.toggleAttribute('hidden', !isOpen);

  // If no key, auto-open settings on first open
  if (isOpen && !apiKey && !settingsOpen) {
    openSettings();
  }

  // Scroll messages to bottom when opening
  if (isOpen) scrollBottom();
}

// ── SETTINGS TOGGLE ────────────────────────────────────────────────────────
function toggleSettings() {
  settingsOpen ? closeSettings() : openSettings();
}
function openSettings() {
  settingsOpen = true;
  apiKeyPanel.classList.add('visible');
  settingsBtn.classList.add('active');
  if (apiKey) {
    apiKeyInput.value = '';
    apiKeyInput.placeholder = '••••••••••••••••••••';
  }
}
function closeSettings() {
  settingsOpen = false;
  apiKeyPanel.classList.remove('visible');
  settingsBtn.classList.remove('active');
  apiKeyInput.value = '';
}

// ── API KEY MANAGEMENT ─────────────────────────────────────────────────────
function handleSaveKey() {
  const val = apiKeyInput.value.trim();
  if (!val) {
    flashInput(apiKeyInput, 'Introduce una API Key válida');
    return;
  }
  if (!val.startsWith('AI') || val.length < 20) {
    flashInput(apiKeyInput, 'Formato inválido (debe empezar por AI…)');
    return;
  }

  try {
    localStorage.setItem(API_KEY_STORAGE, val);
    const savedCheck = localStorage.getItem(API_KEY_STORAGE);
    if (savedCheck !== val) throw new Error('No se pudo verificar el guardado.');
  } catch (err) {
    console.error('Error guardando la API Key:', err);
    addMessage('error', 'No se pudo guardar la API Key en este navegador. Comprueba que no estás en navegación privada y que el navegador permite almacenamiento para esta página.');
    updateStatus('No se pudo guardar la clave');
    return;
  }

  apiKey = val;
  apiKeyInput.value = '';
  onKeyReady();
  closeSettings();
  addMessage('assistant', '✅ API Key guardada correctamente en este navegador. ¡Ya puedes preguntarme lo que quieras sobre Elena!');
}

function handleDeleteKey() {
  try {
    localStorage.removeItem(API_KEY_STORAGE);
  } catch (err) {
    console.error('No se pudo eliminar la API Key:', err);
    addMessage('error', 'El navegador no ha permitido eliminar la clave guardada.');
    return;
  }
  apiKey = '';
  conversationHistory = [];
  apiKeyInput.value = '';

  fab.classList.add('needs-key');
  updateStatus('Configura tu API Key ⚙️');
  disableInput();
  openSettings();
  addMessage('assistant', '🗑 API Key eliminada. Introduce una nueva para seguir usando el asistente.');
}

function onKeyReady() {
  fab.classList.remove('needs-key');
  updateStatus('Gemini 3.8 Flash · Online');
  enableInput();
  if (!apiKey) return;
}

// ── INPUT ENABLE / DISABLE ─────────────────────────────────────────────────
function enableInput() {
  chatInput.disabled  = false;
  chatSend.disabled   = false;
  chatInput.placeholder = 'Pregunta sobre la formación, experiencia, habilidades...';
}
function disableInput() {
  chatInput.disabled  = true;
  chatSend.disabled   = true;
  chatInput.placeholder = 'Configura tu API Key para empezar...';
}

// ── STATUS TEXT ────────────────────────────────────────────────────────────
function updateStatus(text) {
  if (chatStatus) chatStatus.textContent = text;
}

// ── RENDER WELCOME ─────────────────────────────────────────────────────────
function renderWelcome() {
  if (!messagesArea) return;
  const wrap = document.createElement('div');
  wrap.className = 'chat-welcome';

  const bubble = document.createElement('div');
  bubble.className = 'chat-welcome-bubble';
  bubble.textContent = '¡Hola! Soy el asistente virtual de Elena Ferrer. Puedo responderte preguntas sobre su formación, experiencia profesional, habilidades e idiomas. ¿En qué puedo ayudarte?';

  const row = document.createElement('div');
  row.className = 'chat-suggestion-row';
  SUGGESTIONS.forEach(text => {
    const btn = document.createElement('button');
    btn.className = 'chat-suggestion';
    btn.textContent = text;
    btn.addEventListener('click', () => {
      if (!apiKey) { openSettings(); return; }
      chatInput.value = text;
      handleSend();
    });
    row.appendChild(btn);
  });

  wrap.appendChild(bubble);
  wrap.appendChild(row);
  messagesArea.appendChild(wrap);
}

// ── ADD MESSAGE BUBBLE ─────────────────────────────────────────────────────
function addMessage(role, text) {
  if (!messagesArea) return null;

  const wrap = document.createElement('div');
  wrap.className = `chat-msg ${role}`;

  const bubble = document.createElement('div');
  bubble.className = 'msg-bubble';
  bubble.textContent = text;

  const time = document.createElement('span');
  time.className = 'msg-time';
  time.textContent = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

  wrap.appendChild(bubble);
  wrap.appendChild(time);
  messagesArea.appendChild(wrap);
  scrollBottom();
  return wrap;
}

// ── LOADING INDICATOR ──────────────────────────────────────────────────────
function addLoadingBubble() {
  const wrap = document.createElement('div');
  wrap.className = 'chat-msg assistant loading';

  const bubble = document.createElement('div');
  bubble.className = 'msg-bubble';
  bubble.innerHTML = '<span class="dot-typing"></span><span class="dot-typing"></span><span class="dot-typing"></span>';

  wrap.appendChild(bubble);
  messagesArea.appendChild(wrap);
  scrollBottom();
  return wrap;
}

// ── SEND MESSAGE ───────────────────────────────────────────────────────────
async function handleSend() {
  if (isLoading || !apiKey) return;

  const text = chatInput.value.trim();
  if (!text) return;

  // Clear input
  chatInput.value = '';
  chatInput.style.height = 'auto';

  // Show user message
  addMessage('user', text);

  // Add to history
  conversationHistory.push({ role: 'user', parts: [{ text }] });

  // Show loading
  isLoading = true;
  chatSend.disabled = true;
  chatInput.disabled = true;
  updateStatus('Pensando...');

  const loadingBubble = addLoadingBubble();

  try {
    const reply = await callGemini(conversationHistory);

    // Remove loading bubble
    loadingBubble.remove();

    // Show reply
    addMessage('assistant', reply);

    // Add to history
    conversationHistory.push({ role: 'model', parts: [{ text: reply }] });

    updateStatus('Gemini 3.8 Flash · Online');

  } catch (err) {
    loadingBubble.remove();
    const errMsg = formatError(err);
    addMessage('error', errMsg);
    const raw = (err.message || '').toLowerCase();
    if (raw.includes('api_key') || raw.includes('api key') || raw.includes('permission_denied')) {
      updateStatus('Error · Revisa tu API Key');
    } else if (raw.includes('high demand') || raw.includes('unavailable') || raw.includes('503')) {
      updateStatus('Alta demanda · Reintenta en unos segundos');
    } else {
      updateStatus('Error temporal · Reintenta');
    }
    // Remove last user turn from history so user can retry
    conversationHistory.pop();
  } finally {
    isLoading = false;
    if (apiKey) enableInput();
    chatInput.focus();
  }
}

// ── GEMINI API CALL (with automatic retry & fallback) ──────────────────────
function isTransientError(status, msg) {
  const lower = (msg || '').toLowerCase();
  return (
    status === 429 ||
    status === 500 ||
    status === 503 ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('unavailable') ||
    lower.includes('temporarily')
  );
}

async function callGeminiWithModel(model, body) {
  const res = await fetch(`${getGeminiEndpoint(model)}?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    const msg = errData?.error?.message || `HTTP ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }

  const data = await res.json();
  const candidate = data?.candidates?.[0];
  if (!candidate) throw new Error('No se recibió respuesta del modelo.');

  if (candidate.finishReason === 'SAFETY') {
    throw new Error('La respuesta fue bloqueada por filtros de seguridad.');
  }

  const text = candidate?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Respuesta vacía del modelo.');

  return text.trim();
}

async function callGemini(history) {
  const body = {
    system_instruction: {
      parts: [{ text: SYSTEM_PROMPT }]
    },
    contents: history,
    generationConfig: {
      temperature: 0.4,
      topP: 0.9,
      maxOutputTokens: 800,
    },
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT',       threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_HATE_SPEECH',       threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
    ],
  };

  let lastErr = null;
  for (let i = 0; i < GEMINI_FALLBACK_MODELS.length; i++) {
    const model = GEMINI_FALLBACK_MODELS[i];
    try {
      return await callGeminiWithModel(model, body);
    } catch (err) {
      lastErr = err;
      const msg = err.message || '';
      const isKeyErr = msg.includes('API_KEY_INVALID') || msg.includes('API key not valid');
      if (isKeyErr) throw err;

      // Retry next model if transient high-demand or unavailable model
      if (isTransientError(err.status, msg) || msg.includes('no longer available') || msg.includes('not found')) {
        await new Promise(r => setTimeout(r, 600));
        continue;
      }
      throw err;
    }
  }

  throw lastErr || new Error('No se pudo conectar con Gemini.');
}

// ── ERROR FORMATTER ────────────────────────────────────────────────────────
function formatError(err) {
  const msg = err.message || 'Error desconocido';
  const lower = msg.toLowerCase();

  if (msg.includes('API_KEY_INVALID') || msg.includes('API key not valid')) {
    return '❌ La API Key no es válida. Ve a ⚙️ ajustes, elimínala e introduce una correcta desde Google AI Studio.';
  }
  if (lower.includes('high demand') || lower.includes('overloaded') || lower.includes('unavailable') || err.status === 503) {
    return '⏳ Gemini tiene mucha demanda ahora mismo (error temporal de Google). Por favor, vuelve a enviar tu pregunta en unos segundos.';
  }
  if (msg.includes('QUOTA') || msg.includes('quota')) {
    return '⚠️ Has alcanzado el límite de tu cuota de Gemini. Espera unos minutos o comprueba tu plan en Google AI Studio.';
  }
  if (msg.includes('PERMISSION_DENIED')) {
    return '🔒 Permiso denegado. Asegúrate de que tu API Key tiene acceso a Gemini.';
  }
  if (msg.includes('fetch') || msg.includes('network') || msg.includes('NetworkError')) {
    return '📡 Error de red. Comprueba tu conexión a internet e inténtalo de nuevo.';
  }

  return `❌ Error: ${msg}`;
}

// ── HELPERS ────────────────────────────────────────────────────────────────
function scrollBottom() {
  if (messagesArea) {
    requestAnimationFrame(() => {
      messagesArea.scrollTop = messagesArea.scrollHeight;
    });
  }
}

function flashInput(input, placeholder) {
  const original = input.placeholder;
  input.placeholder = placeholder;
  input.style.borderColor = 'rgba(220,50,50,0.5)';
  setTimeout(() => {
    input.placeholder = original;
    input.style.borderColor = '';
  }, 2500);
}

// ── EXPORT init for main script.js ────────────────────────────────────────
window.initChat = initChat;
