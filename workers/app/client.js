// The su94r phone app (served by su94r-proxy as /app/app.js, after REPORT_SCRIPT from
// workers/doctor.js, which supplies esc() and reportHtml()). Server routes: workers/app.js.
//
// The phone's token is the one it got from a share code (su94r Mini → Share to another phone);
// it is kept in this browser's storage under the same name the /tv page uses, so a phone linked
// there already has the app. Nothing here dials out anywhere but this server.
//
// English and Spanish: every phone picks its own language (More → Language); t() turns the
// English text into Spanish from ES below, and the server answers in the same language
// (X-Su94r-Lang).
(() => {
  'use strict';
  const K = { token: 'su94rScreenToken', role: 'su94rShared', ns: 'su94rNsToken', last: 'su94rAppLast', me: 'su94rAppMe', tab: 'su94rAppTab', pid: 'su94rAppPid', range: 'su94rAppRange', days: 'su94rAppDays', lang: 'su94rAppLang', card: 'su94rAppCard', queue: 'su94rAppQueue', cal: 'su94rAppCal', wunit: 'su94rAppWeightUnit', tzSkip: 'su94rAppTzSkip', medals: 'su94rAppMedals', installSkip: 'su94rAppInstallSkip' };
  const mem = {};
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return k in mem ? mem[k] : null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { delete mem[k]; } },
  };
  const readJson = (k) => { try { return JSON.parse(store.get(k) || 'null'); } catch (e) { return null; } };
  const $ = (id) => document.getElementById(id);
  const MIN = 60e3, HOUR = 3600e3, DAY = 864e5;
  const ARROW = ['', '↓', '↘', '→', '↗', '↑'];
  const ANDROID_APK = 'https://github.com/k3nnyw0lf/su94r/releases/latest/download/su94r-android.apk';
  const IOS_STORE = 'https://apps.apple.com/app/id6841257277';
  const IOS_BETA = 'https://testflight.apple.com/join/axAHR6qc';
  // Unlimited permanent on-phone history archive (IndexedDB — no 30-day or 90-day cap).
  const phoneDb = (() => {
    let dbP = null;
    const open = () => {
      if (dbP) return dbP;
      if (typeof indexedDB === 'undefined') return Promise.resolve(null);
      dbP = new Promise((res) => {
        try {
          const req = indexedDB.open('su94rPhoneArchive', 1);
          req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('points')) req.result.createObjectStore('points'); };
          req.onsuccess = () => res(req.result);
          req.onerror = () => res(null);
        } catch (e) { res(null); }
      });
      return dbP;
    };
    const keyOf = (pid) => String(pid || 'default');
    async function load(pid) {
      const db = await open(); if (!db) return [];
      return new Promise((res) => {
        try {
          const r = db.transaction('points', 'readonly').objectStore('points').get(keyOf(pid));
          r.onsuccess = () => res(Array.isArray(r.result) ? r.result : []);
          r.onerror = () => res([]);
        } catch (e) { res([]); }
      });
    }
    async function merge(pid, incoming) {
      const list = Array.isArray(incoming) ? incoming.filter((p) => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])) : [];
      const curPts = await load(pid);
      if (!list.length) return curPts;
      const map = new Map();
      for (const p of curPts) map.set(Math.round(p[0] / 1000), [p[0], p[1]]);
      let changed = false;
      for (const p of list) {
        const k = Math.round(p[0] / 1000);
        if (!map.has(k)) { map.set(k, [p[0], p[1]]); changed = true; }
      }
      if (!changed && curPts.length) return curPts;
      const merged = [...map.values()].sort((a, b) => a[0] - b[0]);
      const db = await open();
      if (db) {
        try { db.transaction('points', 'readwrite').objectStore('points').put(merged, keyOf(pid)); } catch (e) { /* quota */ }
      }
      return merged;
    }
    return { load, merge };
  })();

  // ---------- language ----------
  const ES = {
    // tabs and common
    'Now': 'Ahora', 'History': 'Historial', 'Log': 'Registrar', 'Report': 'Informe', 'More': 'Más',
    'Loading…': 'Cargando…', 'Cancel': 'Cancelar', 'Close': 'Cerrar', 'Save': 'Guardar', 'Remove': 'Quitar', 'Removed.': 'Quitado.', 'Saved.': 'Guardado.',
    'Undo': 'Deshacer', 'Copy': 'Copiar', 'Copied': 'Copiado', 'Person': 'Persona', 'Edit': 'Editar',
    'Today': 'Hoy', 'Yesterday': 'Ayer', 'just now': 'ahora mismo', '{m} min ago': 'hace {m} min', '{h} h {m} min ago': 'hace {h} h {m} min',
    'This phone is no longer linked.': 'Este teléfono ya no está vinculado.', 'The server answered {s}.': 'El servidor respondió {s}.',
    'Updated {ago}': 'Actualizado {ago}', 'Offline · last {time}': 'Sin conexión · última {time}',
    // linking
    'Linking this phone…': 'Vinculando este teléfono…', 'That code did not work ({s}).': 'Ese código no funcionó ({s}).',
    'su94r on this phone': 'su94r en este teléfono',
    'Live glucose, history, logging and your 14-day report, with every computer off.': 'Glucosa en vivo, historial, registros y tu informe de 14 días, con todas las computadoras apagadas.',
    'On your computer open <b>su94r Mini → Health vault → Share to another phone</b>.': 'En tu computadora abre <b>su94r Mini → Health vault → Share to another phone</b>.',
    'Press <b>My other phone</b> (or <b>A family member\'s phone</b>).': 'Pulsa <b>My other phone</b> (o <b>A family member\'s phone</b>).',
    'Scan the code with this phone\'s camera and open the link.': 'Escanea el código con la cámara de este teléfono y abre el enlace.',
    'Linked before on this phone\'s /tv page? Open this app in that same browser.': '¿Ya lo vinculaste en la página /tv de este teléfono? Abre esta app en ese mismo navegador.',
    'This phone was removed in su94r Mini, so it no longer shows the glucose. Scan a new code to link it again.': 'Este teléfono se quitó en su94r Mini y ya no muestra la glucosa. Escanea un código nuevo para vincularlo otra vez.',
    // graph and Now
    'Glucose graph': 'Gráfica de glucosa', 'in range': 'en rango', 'low': 'baja', 'high': 'alta', 'insulin': 'insulina', 'carbs': 'carbohidratos',
    'Waiting for the first reading…': 'Esperando la primera lectura…', 'Offline, and no reading saved on this phone yet.': 'Sin conexión y sin lecturas guardadas en este teléfono todavía.',
    'Offline · showing the last reading this phone saw': 'Sin conexión · mostrando la última lectura que vio este teléfono',
    'A low alert is waiting': 'Hay una alerta de baja pendiente', 'Tap once it is handled; the reminders stop.': 'Tócalo cuando esté atendida; los recordatorios paran.', 'I\'m OK': 'Estoy bien',
    'Treating: {g} g at {time}': 'Tratando: {g} g a las {time}', 'Recheck at {time}, in {n} min.': 'Volver a revisar a las {time}, en {n} min.', 'Time to recheck.': 'Hora de volver a revisar.',
    'Logged on {who}.': 'Registrado en {who}.', 'su94r tells you at the recheck where it went. Still low, the reminders start again.': 'su94r te dice en la revisión cómo va. Si sigue baja, los recordatorios vuelven a empezar.',
    'Treat the low': 'Tratar la baja', 'Your plan: {plan}': 'Tu plan: {plan}', 'I treated it with {g} g': 'La traté con {g} g',
    'Logs the carbs, stops the reminders, and rechecks in {n} min.': 'Registra los carbohidratos, para los recordatorios y vuelve a revisar en {n} min.',
    'falling fast': 'bajando rápido', 'falling': 'bajando', 'steady': 'estable', 'rising': 'subiendo', 'rising fast': 'subiendo rápido',
    '{d} in 15 min · ': '{d} en 15 min · ', 'no reading yet': 'sin lecturas todavía', 'Urgent low': 'Baja urgente', 'Low': 'Baja', '{what}: below {v} {u}': '{what}: por debajo de {v} {u}',
    'No new reading for {t}. The sensor or the phone running LibreLink may be out of range.': 'Sin lecturas nuevas desde hace {t}. El sensor o el teléfono con LibreLink pueden estar fuera de alcance.',
    'Hours shown': 'Horas mostradas', 'Glucose for the last {n} hours': 'Glucosa de las últimas {n} horas',
    'Where it may head': 'Hacia dónde puede ir', 'In 30 min': 'En 30 min', 'In 1 hour': 'En 1 hora', '<b>{when}</b>: about {v} ({lo}–{hi})': '<b>{when}</b>: unos {v} ({lo}–{hi})',
    'An estimate from su94r Mini\'s learner, made {ago} from your own past data. Not a reason to dose.': 'Un estimado del aprendizaje de su94r Mini, hecho {ago} con tus propios datos. No es una razón para dosificar.',
    'Sensor has ended': 'El sensor terminó', 'Sensor ends today at {time}': 'El sensor termina hoy a las {time}', 'Sensor ends tomorrow at {time}': 'El sensor termina mañana a las {time}',
    'Sensor ends in {n} days ({date})': 'El sensor termina en {n} días ({date})',
    // History
    'Days shown': 'Días mostrados', '1 day': '1 día', '{n} d': '{n} d', 'Loading {n} days of readings…': 'Cargando {n} días de lecturas…', 'Loading 1 day of readings…': 'Cargando 1 día de lecturas…',
    'The server has no readings for this period yet. It saves every reading from now on, and su94r Mini on your computer copies its own history once.': 'El servidor todavía no tiene lecturas de este periodo. Guarda cada lectura desde ahora, y su94r Mini en tu computadora copia su propio historial una vez.',
    '‹ Back': '‹ Atrás', 'average': 'promedio', 'lowest': 'más baja', 'highest': 'más alta', 'lows': 'bajas', 'GMI': 'GMI', 'Glucose on {day}': 'Glucosa el {day}',
    '{b} below · {a} above · readings for {c} of the time': '{b} por debajo · {a} por encima · lecturas el {c} del tiempo',
    'Glucose for the last {n} days': 'Glucosa de los últimos {n} días',
    'The server has readings from {day}. Each day fills in more; su94r Mini on your computer also copies the history it has kept.': 'El servidor tiene lecturas desde {day}. Cada día se llena más; su94r Mini en tu computadora también copia el historial que guardó.',
    'Patterns': 'Patrones', 'From the last 14 days. It describes what repeated; it does not advise.': 'De los últimos 14 días. Describe lo que se repitió; no aconseja.', 'No clear patterns yet.': 'Todavía no hay patrones claros.',
    'Day by day': 'Día por día', 'Tap a day to see it.': 'Toca un día para verlo.',
    // Log
    'Nothing logged in the last 48 hours.': 'Nada registrado en las últimas 48 horas.', 'Logging': 'Registros',
    'This phone shows the glucose and the history. It can\'t log yet: the owner can allow it in su94r Mini (Share to another phone) or in their own su94r app (More).': 'Este teléfono muestra la glucosa y el historial. Todavía no puede registrar: el dueño lo puede permitir en su94r Mini (Share to another phone) o en su propia app su94r (Más).',
    'Last 48 hours': 'Últimas 48 horas', 'Rapid insulin': 'Insulina rápida', 'Long-acting': 'Acción prolongada', 'Carbs': 'Carbohidratos', 'Other insulin': 'Otra insulina',
    'Regular': 'Regular', 'NPH': 'NPH', 'Pre-mixed': 'Premezclada', 'Less': 'Menos', 'grams': 'gramos', 'units': 'unidades', 'When': 'Cuándo',
    '15 min ago': 'hace 15 min', '30 min ago': 'hace 30 min', '1 h ago': 'hace 1 h', '2 h ago': 'hace 2 h', 'Log {what}': 'Registrar {what}', 'Choose an amount': 'Elige una cantidad',
    'Logged doses reach su94r Mini, Alexa and the double-dose check. su94r never suggests a dose.': 'Las dosis registradas llegan a su94r Mini, Alexa y la revisión de doble dosis. su94r nunca sugiere una dosis.',
    '📷 Estimate from a photo': '📷 Estimar con una foto', 'Looking at the photo…': 'Mirando la foto…',
    'About <b>{g} g</b> of carbs (likely {lo}–{hi} g, {conf} confidence)': 'Unos <b>{g} g</b> de carbohidratos (probablemente {lo}–{hi} g, confianza {conf})',
    'Photo estimates are rough: check the number before logging.': 'Los estimados por foto son aproximados: revisa el número antes de registrar.', 'about {g} g': 'unos {g} g',
    '🎤 Say it: "4 units rapid" or "40 grams"': '🎤 Dilo: "4 unidades de rápida" o "40 gramos"', '🎤 Listening…': '🎤 Escuchando…',
    'The microphone is blocked for su94r. Allow it in the browser settings.': 'El micrófono está bloqueado para su94r. Permítelo en la configuración del navegador.',
    'Did not catch that. Try again.': 'No lo entendí. Intenta otra vez.', 'Heard "{t}".': 'Escuché "{t}".',
    'Log {what}, {when}?': '¿Registrar {what}, {when}?', 'now': 'ahora', 'For {name}.': 'Para {name}.', 'Log it': 'Registrar', 'Not logged': 'No se registró',
    'Log {what} anyway?': '¿Registrar {what} de todos modos?', 'Check before logging a second dose.': 'Revisa antes de registrar una segunda dosis.', 'Log anyway': 'Registrar de todos modos',
    'This phone could not open that photo.': 'Este teléfono no pudo abrir esa foto.', 'The photo check answered {s}.': 'La revisión de la foto respondió {s}.',
    'Could not read that photo. Type the grams instead.': 'No se pudo leer esa foto. Escribe los gramos.', 'No food seen in that photo. Type the grams instead.': 'No se ve comida en esa foto. Escribe los gramos.',
    // treating
    'Log {g} g to treat the low?': '¿Registrar {g} g para tratar la baja?', 'The reminders stop, and su94r rechecks in {n} minutes.': 'Los recordatorios paran y su94r vuelve a revisar en {n} minutos.',
    'Got it. Reminders for this low stop.': 'Entendido. Los recordatorios de esta baja paran.', 'That alert was already answered.': 'Esa alerta ya se respondió.', 'Could not reach the server. Try again.': 'No se pudo conectar con el servidor. Intenta otra vez.',
    // Report and labs
    'Making the 14-day report…': 'Preparando el informe de 14 días…', 'Print or save as PDF': 'Imprimir o guardar como PDF',
    'For your doctor: su94r Mini → Health vault → <b>Live link for my doctor</b> makes a private link that always shows this report.': 'Para tu médico: su94r Mini → Health vault → <b>Live link for my doctor</b> crea un enlace privado que siempre muestra este informe.',
    'Lab results': 'Resultados de laboratorio', 'None yet. An A1c typed in here shows in the report and the doctor\'s link next to the GMI.': 'Ninguno todavía. Una A1c anotada aquí aparece en el informe y en el enlace del médico junto al GMI.',
    'Add a lab result': 'Agregar un resultado', 'Test': 'Prueba', 'A1c (%)': 'A1c (%)', 'Another test': 'Otra prueba', 'Name': 'Nombre', 'for example LDL cholesterol': 'por ejemplo colesterol LDL',
    'Unit': 'Unidad', 'for example mg/dL': 'por ejemplo mg/dL', 'Result': 'Resultado', 'Date of the test': 'Fecha de la prueba', 'Saved. It shows in the report.': 'Guardado. Aparece en el informe.',
    'Results and refills online': 'Resultados y recetas en línea', 'Each opens the site in a new tab; you sign in there. su94r never signs in for you.': 'Cada uno abre el sitio en otra pestaña; ahí inicias sesión tú. su94r nunca inicia sesión por ti.',
    'Add your MyChart and pharmacy': 'Agregar tu MyChart y tu farmacia', 'Change MyChart or pharmacy': 'Cambiar MyChart o farmacia', 'Your MyChart and pharmacy': 'Tu MyChart y tu farmacia',
    'Your doctor\'s MyChart address': 'La dirección del MyChart de tu médico',
    'Not sure? <a href="{url}" target="_blank" rel="noopener noreferrer">Find your MyChart</a>, sign in, then copy the address from the address bar.': '¿No sabes cuál es? <a href="{url}" target="_blank" rel="noopener noreferrer">Busca tu MyChart</a>, inicia sesión y copia la dirección de la barra de direcciones.',
    'Pharmacy': 'Farmacia', 'No pharmacy': 'Sin farmacia', 'Another pharmacy': 'Otra farmacia', 'Its website': 'Su sitio web',
    // supplies
    'Supplies': 'Suministros', 'Add supplies': 'Agregar suministros', 'What': 'Qué', 'On hand now (units of insulin, or sensors)': 'Lo que tienes ahora (unidades de insulina o sensores)',
    'A U-100 pen holds 300 units; a 10 mL vial 1000.': 'Una pluma U-100 trae 300 unidades; un frasco de 10 mL, 1000.', 'Remind me when it is down to': 'Avísame cuando quede',
    'for example 300 units, or 1 sensor': 'por ejemplo 300 unidades o 1 sensor', 'Refill date (optional)': 'Fecha de surtido (opcional)',
    'Long-acting insulin': 'Insulina de acción prolongada', 'Regular insulin': 'Insulina regular', 'NPH insulin': 'Insulina NPH', 'Pre-mixed insulin': 'Insulina premezclada', 'Sensors': 'Sensores',
    '{n} {u} left': 'quedan {n} {u}', 'sensors': 'sensores', 'refill {date}': 'surtido {date}', 'Nothing tracked yet.': 'Nada en seguimiento todavía.', 'Add insulin or sensors': 'Agregar insulina o sensores',
    'Counts down as doses are logged (pen priming is not counted) and as new sensors start. su94r reminds you by day when it runs low or a refill is due.': 'Baja la cuenta con cada dosis registrada (sin contar el cebado de la pluma) y con cada sensor nuevo. su94r te avisa de día cuando queda poco o toca surtir.',
    // More
    'Installed. Open su94r from the home screen.': 'Instalada. Abre su94r desde la pantalla de inicio.', 'Put su94r on the home screen like any app.': 'Pon su94r en la pantalla de inicio como cualquier app.', 'Install su94r': 'Instalar su94r',
    'In Safari tap <b>Share</b>, then <b>Add to Home Screen</b>.': 'En Safari toca <b>Compartir</b> y luego <b>Agregar a inicio</b>.', 'In Chrome tap <b>⋮</b>, then <b>Install app</b> or <b>Add to Home screen</b>.': 'En Chrome toca <b>⋮</b> y luego <b>Instalar app</b> o <b>Agregar a la pantalla principal</b>.',
    'This phone is linked. Turn on its low alerts below, and install the app.': 'Este teléfono está vinculado. Enciende sus alertas de baja abajo e instala la app.',
    'Low alerts in this app': 'Alertas de baja en esta app', 'Install': 'Instalar',
    'On iPhone, install the app first (Safari: Share → <b>Add to Home Screen</b>), open it from the home screen, then turn alerts on here.': 'En iPhone, instala primero la app (Safari: Compartir → <b>Agregar a inicio</b>), ábrela desde la pantalla de inicio y luego enciende las alertas aquí.',
    'This browser cannot show alerts from the app. Use ntfy or Telegram below.': 'Este navegador no puede mostrar alertas de la app. Usa ntfy o Telegram abajo.',
    'Notifications are blocked for su94r on this phone. Allow them in the phone\'s settings, then come back here.': 'Las notificaciones están bloqueadas para su94r en este teléfono. Permítelas en la configuración del teléfono y vuelve aquí.',
    'On.': 'Encendidas.', 'This phone rings when a low is not handled (once the owner switches on “Tell caregivers too”).': 'Este teléfono suena cuando una baja no se atiende (cuando el dueño encienda “Tell caregivers too”).',
    'This phone rings for every low until “I\'m OK”, for Low soon and for sensor warnings.': 'Este teléfono suena con cada baja hasta “Estoy bien”, con “baja pronto” y con avisos del sensor.',
    'Send a test': 'Enviar una prueba', 'Turn off': 'Apagar', 'Ring this phone when a low is not handled.': 'Que este teléfono suene cuando una baja no se atienda.',
    'Ring this phone for lows, with an “I\'m OK” button. No other app needed.': 'Que este teléfono suene con las bajas, con un botón “Estoy bien”. No hace falta otra app.', 'Ring for lows on this phone': 'Sonar con las bajas en este teléfono',
    'Your phone\'s silent and Do Not Disturb settings still apply; for nights, let su94r (or Chrome) through.': 'El modo silencio y No molestar del teléfono siguen aplicando; para las noches, deja pasar a su94r (o a Chrome).',
    'Also on ntfy or Telegram': 'También en ntfy o Telegram', 'You are told when a low is not handled.': 'Te avisan cuando una baja no se atiende.', ' The owner has not switched family alerts on yet.': ' El dueño todavía no encendió las alertas para la familia.',
    'The same alerts as the owner: every low, repeated until “I\'m OK”.': 'Las mismas alertas que el dueño: cada baja, repetida hasta “Estoy bien”.', ' The same alerts can also come through <b>ntfy</b> (free) or Telegram.': ' Las mismas alertas también pueden llegar por <b>ntfy</b> (gratis) o Telegram.',
    'Subscribe in ntfy': 'Suscribirse en ntfy', 'Open in the browser': 'Abrir en el navegador', 'Get ntfy:': 'Obtén ntfy:', 'Or in ntfy tap + and paste': 'O en ntfy toca + y pega',
    'Low alerts are not set up on the server yet: su94r Mini → Health vault → Low alerts.': 'Las alertas de baja todavía no están configuradas en el servidor: su94r Mini → Health vault → Low alerts.',
    'Prefer Telegram? <a class="btn ghost" href="{url}">Open in Telegram</a> then press <b>Start</b>. The link works once, for 15 minutes.': '¿Prefieres Telegram? <a class="btn ghost" href="{url}">Abrir en Telegram</a> y pulsa <b>Iniciar</b>. El enlace funciona una vez, por 15 minutos.',
    'Watch and widgets': 'Reloj y widgets', 'In <b>GlucoDataHandler</b> (free, also on the Pixel Watch): Sources → Nightscout, with this address and token.': 'En <b>GlucoDataHandler</b> (gratis, también en el Pixel Watch): Sources → Nightscout, con esta dirección y token.',
    'Family phones': 'Teléfonos de la familia', 'Could not load the family phones.': 'No se pudieron cargar los teléfonos de la familia.',
    'No family phones linked yet. Make a family code in su94r Mini → Share to another phone.': 'Todavía no hay teléfonos de la familia. Crea un código de familia en su94r Mini → Share to another phone.',
    'A family member who lives with you can log doses and meals too. Their doses get the same double-dose check.': 'Un familiar que vive contigo también puede registrar dosis y comidas. Sus dosis pasan por la misma revisión de doble dosis.',
    'can log': 'puede registrar', 'reads only': 'solo lee', 'Stop logging': 'Quitar registros', 'Allow logging': 'Permitir registros',
    'That phone can log now.': 'Ese teléfono ya puede registrar.', 'That phone reads only now.': 'Ese teléfono ahora solo lee.',
    'This phone': 'Este teléfono', 'A family member\'s phone: it reads and logs (the owner allowed it).': 'Teléfono de un familiar: lee y registra (el dueño lo permitió).',
    'A family member\'s phone: it reads; the owner can allow it to log.': 'Teléfono de un familiar: lee; el dueño le puede permitir registrar.', 'Your own phone: it reads and logs.': 'Tu propio teléfono: lee y registra.',
    ' Named “{name}” in su94r Mini.': ' Se llama “{name}” en su94r Mini.', 'Unlink this phone': 'Desvincular este teléfono',
    'su94r · not a medical device. Readings come from LibreLinkUp and can be a few minutes behind.': 'su94r · no es un dispositivo médico. Las lecturas vienen de LibreLinkUp y pueden llevar unos minutos de atraso.',
    'Language': 'Idioma', 'Unlink this phone?': '¿Desvincular este teléfono?', 'Unlink': 'Desvincular',
    'It stops showing the glucose here. To link it again, scan a new code from su94r Mini.': 'Deja de mostrar la glucosa aquí. Para vincularlo otra vez, escanea un código nuevo de su94r Mini.',
    'Alerts are on. Send a test to hear one.': 'Las alertas están encendidas. Envía una prueba para escuchar una.', 'App alerts are off on this phone.': 'Las alertas de la app están apagadas en este teléfono.',
    'Test sent. It should ring in a few seconds.': 'Prueba enviada. Debe sonar en unos segundos.',
    'The app is still installing its helper. Try again in a moment.': 'La app todavía está instalando su ayudante. Intenta en un momento.',
    'Notifications were not allowed. Allow them for su94r in the phone\'s settings, then try again.': 'No se permitieron las notificaciones. Permítelas para su94r en la configuración del teléfono e intenta otra vez.',
    // source names, kinds and amounts
    'phone': 'teléfono', 'meal': 'comida', 'rapid': 'rápida', 'regular': 'regular', 'long-acting': 'de acción prolongada', 'pre-mixed': 'premezclada',
    // modes, bedside screen, emergency card
    '🏃 Exercise mode': '🏃 Modo ejercicio', '🤒 Sick-day mode': '🤒 Modo día de enfermedad', 'End': 'Terminar', 'Exercise mode': 'Modo ejercicio', 'Sick day': 'Día de enfermedad', 'Bedside screen': 'Pantalla de noche',
    'Low soon warns earlier. Ends at {time}.': '“Baja pronto” avisa antes. Termina a las {time}.', 'A check-in every 4 hours while awake. Ends at {time}.': 'Una revisión cada 4 horas mientras estás despierto. Termina a las {time}.',
    'Low soon warns earlier, from 10 mg/dL above your low line and 30 minutes ahead. It ends by itself.': '“Baja pronto” avisa antes: desde 10 mg/dL por encima de tu línea de baja y con 30 minutos de anticipación. Termina sola.',
    'A check-in every 4 hours while awake (every 2 when above 250): ketones, fluids, your sick-day plan. It ends by itself.': 'Una revisión cada 4 horas mientras estás despierto (cada 2 por encima de 250): cetonas, líquidos y tu plan para días de enfermedad. Termina sola.',
    'Last reading {ago}': 'Última lectura {ago}', 'Quiet until {time}': 'Silencio hasta las {time}', 'Quiet 10 min': 'Silenciar 10 min',
    'Keeps the screen on. Turns red and beeps for a low. Keep the phone charging and its volume up.': 'Mantiene la pantalla encendida. Se pone roja y pita con una baja. Deja el teléfono cargando y con el volumen alto.',
    'Emergency card': 'Tarjeta de emergencia', 'No note yet.': 'Todavía no hay nota.', 'No one to call yet.': 'Todavía no hay a quién llamar.',
    'A page anyone can open from a QR code when you cannot speak for yourself: what you wrote, what to do for a low (your plan), the glucose now if you allow it, and whom to call.': 'Una página que cualquiera puede abrir con un código QR cuando no puedas hablar por ti: lo que escribiste, qué hacer con una baja (tu plan), la glucosa ahora si lo permites y a quién llamar.',
    'Shows the glucose now.': 'Muestra la glucosa actual.', 'Does not show the glucose.': 'No muestra la glucosa.', 'Opening it tells you and your family.': 'Al abrirla te avisa a ti y a tu familia.', 'Opening it tells no one.': 'Al abrirla no avisa a nadie.',
    'Edit card': 'Editar tarjeta', 'QR code of the emergency card': 'Código QR de la tarjeta de emergencia', 'Open the card': 'Abrir la tarjeta', 'New link': 'Enlace nuevo', 'Make the card link': 'Crear el enlace de la tarjeta',
    'Long-press the picture to save it, then set it as your lock-screen picture, or print it for your wallet.': 'Mantén presionada la imagen para guardarla y ponla en la pantalla de bloqueo, o imprímela para la cartera.',
    'A card link was made on {date} (on another device). Make a new link to show its code here; the old one stops working.': 'Se hizo un enlace de tarjeta el {date} (en otro dispositivo). Crea un enlace nuevo para ver su código aquí; el anterior deja de funcionar.',
    'Last opened {ago}.': 'Última vez abierta: {ago}.', 'Phone': 'Teléfono', 'What responders should know': 'Lo que deben saber quienes te ayuden',
    'for example: Type 1 diabetes, uses insulin. Allergic to penicillin.': 'por ejemplo: Diabetes tipo 1, usa insulina. Alérgico a la penicilina.', 'Whom to call (up to 3)': 'A quién llamar (hasta 3)',
    'Show the glucose now': 'Mostrar la glucosa actual', 'Tell me and my family when it is opened': 'Avisarme a mí y a mi familia cuando la abran', 'Card language (the reader can switch)': 'Idioma de la tarjeta (quien la lea puede cambiarlo)',
    'The card link is ready.': 'El enlace de la tarjeta está listo.', 'Make a new card link?': '¿Crear un enlace nuevo?', 'The old QR code stops working. Replace it wherever you saved or printed it.': 'El código QR anterior deja de funcionar. Reemplázalo donde lo hayas guardado o impreso.',
    'Turn the card off?': '¿Apagar la tarjeta?', 'Its QR code stops working at once. You can make a new one later.': 'Su código QR deja de funcionar enseguida. Puedes crear uno nuevo después.', 'The card is off.': 'La tarjeta está apagada.',
    'MEDICAL INFORMATION': 'INFORMACIÓN MÉDICA', 'Scan for what to do': 'Escanea para saber qué hacer',
    // barcode, favorites, notes, edit, offline
    '📦 Scan a barcode': '📦 Escanear un código de barras', 'Scan a barcode': 'Escanear un código de barras', 'Point the camera at the barcode.': 'Apunta la cámara al código de barras.',
    'This phone cannot scan in the browser. Type the numbers under the barcode.': 'Este teléfono no puede escanear en el navegador. Escribe los números debajo del código.',
    'Barcode number': 'Número del código de barras', 'Look it up': 'Buscar', 'Looking it up…': 'Buscando…', 'Not found': 'No se encontró', 'No carbs listed': 'Sin carbohidratos en la lista',
    'A barcode is 8 to 14 digits.': 'Un código de barras tiene de 8 a 14 dígitos.',
    '{name} has no carbs listed in Open Food Facts. Type the carbs from the label.': '{name} no tiene carbohidratos en Open Food Facts. Escribe los carbohidratos de la etiqueta.',
    'That barcode is not in Open Food Facts yet. Type the carbs from the label.': 'Ese código todavía no está en Open Food Facts. Escribe los carbohidratos de la etiqueta.',
    '{g} g of carbs per serving ({size})': '{g} g de carbohidratos por porción ({size})', '{g} g of carbs per 100 g': '{g} g de carbohidratos por cada 100 g',
    'Servings': 'Porciones', 'How many grams did you eat?': '¿Cuántos gramos comiste?', 'Use {g} g': 'Usar {g} g', 'From Open Food Facts. Check the label.': 'De Open Food Facts. Revisa la etiqueta.',
    'Favorites': 'Favoritas', 'Name it to keep it as a favorite (optional)': 'Ponle nombre para guardarla como favorita (opcional)', 'Remove from favorites': 'Quitar de favoritas', '★ {name}': '★ {name}',
    'Note': 'Nota', 'What happened? (optional with a tag)': '¿Qué pasó? (opcional con una etiqueta)', 'Save note': 'Guardar nota', 'Tags': 'Etiquetas',
    'Exercise': 'Ejercicio', 'Stress': 'Estrés', 'Sick': 'Enfermedad', 'Alcohol': 'Alcohol', 'Period': 'Menstruación', 'Travel': 'Viaje', 'Eating out': 'Comer fuera',
    'Notes show on the graph, in the report and in the patterns: su94r looks at what follows each tag.': 'Las notas salen en la gráfica, en el informe y en los patrones: su94r mira qué pasa después de cada etiqueta.',
    'Change this entry': 'Cambiar este registro', 'Carbs (grams)': 'Carbohidratos (gramos)', 'Insulin (units)': 'Insulina (unidades)', 'Kind': 'Tipo', 'Minutes ago': 'Hace cuántos minutos',
    'waiting to send': 'esperando para enviar', 'No signal: saved on this phone; it sends by itself when back online.': 'Sin señal: guardado en este teléfono; se envía solo cuando vuelva la conexión.',
    'Saved while offline: {what}.': 'Guardado sin conexión: {what}.', 'Do not log': 'No registrar', 'Could not send a saved entry: {e}': 'No se pudo enviar un registro guardado: {e}', 'note': 'nota',
    // active insulin, goals, months, calendar
    'Active insulin: about {u} u': 'Insulina activa: unas {u} u', 'last {what} at {time}': 'última {what} a las {time}', '🔥 {n} days in a row at {goal}%+ in range': '🔥 {n} días seguidos con {goal}%+ en rango',
    'Goal: {goal}% in range': 'Meta: {goal}% en rango', 'days in a row': 'días seguidos', 'best run': 'mejor racha', 'last 7 days': 'últimos 7 días', 'days with no lows': 'días sin bajas',
    'Today so far: {p} in range, on track.': 'Hoy hasta ahora: {p} en rango, vas bien.', 'Today so far: {p} in range.': 'Hoy hasta ahora: {p} en rango.', 'Change goal': 'Cambiar la meta',
    'Streaks count full days kept on the server; the first appears after the next night check.': 'Las rachas cuentan los días completos guardados en el servidor; la primera aparece después del próximo chequeo nocturno.',
    'Month by month': 'Mes a mes', 'GMI from the average of each month; squares are your lab A1c results.': 'GMI del promedio de cada mes; los cuadrados son tus resultados de A1c del laboratorio.', 'lab A1c': 'A1c de laboratorio', 'GMI by month and lab A1c': 'GMI por mes y A1c de laboratorio',
    'Time-in-range goal': 'Meta de tiempo en rango', 'The usual goal is 70% of the day between your low and high lines. Pick yours with your doctor.': 'La meta usual es 70% del día entre tus líneas de baja y alta. Elige la tuya con tu médico.', 'Goal': 'Meta',
    'Calendar': 'Calendario', 'Sensor changes, refill and run-out dates, and doctor visits, in Google, Apple or Outlook calendar. It updates by itself.': 'Cambios de sensor, fechas de surtido y de cuándo se acaba, y citas médicas, en el calendario de Google, Apple u Outlook. Se actualiza solo.',
    'No doctor visits ahead.': 'No hay citas médicas próximas.', 'Add a doctor visit': 'Agregar una cita médica', 'Subscribe once:': 'Suscríbete una vez:', 'Google Calendar': 'Google Calendar', 'Apple or Outlook': 'Apple u Outlook',
    'A calendar link exists on another device. Make a new link to subscribe from here; the old one stops working.': 'Hay un enlace de calendario en otro dispositivo. Crea uno nuevo para suscribirte desde aquí; el anterior deja de funcionar.',
    'Add to my calendar': 'Agregar a mi calendario', 'Doctor visit': 'Cita médica', 'Date': 'Fecha', 'Time': 'Hora', 'With whom (for example Dr. Lee)': 'Con quién (por ejemplo Dra. Lee)', 'Where (optional)': 'Dónde (opcional)',
    'Make a new calendar link?': '¿Crear un enlace de calendario nuevo?', 'Calendars subscribed to the old link stop updating. Subscribe again with the new one.': 'Los calendarios suscritos al enlace anterior dejan de actualizarse. Suscríbete otra vez con el nuevo.',
    'The calendar link is ready.': 'El enlace del calendario está listo.', 'The calendar link is off.': 'El enlace del calendario está apagado.',
    // reach, morning, driving
    'Your low alerts reach no phone': 'Tus alertas de baja no llegan a ningún teléfono', 'A low at night would ring nowhere. Turn on alerts on this phone, then run a drill.': 'Una baja de noche no sonaría en ningún lado. Enciende las alertas en este teléfono y luego haz un simulacro.',
    'Run an alert drill': 'Hacer un simulacro de alerta', 'Alerts not tested yet': 'Alertas sin probar', 'Run a drill: su94r sends a test to every channel and records which ones reached you.': 'Haz un simulacro: su94r envía una prueba a cada canal y anota cuáles te llegaron.',
    'Last night: {n} lows, none answered': 'Anoche: {n} bajas, ninguna respondida', 'Last night: a low, not answered': 'Anoche: una baja, sin responder', 'Last night: {n} lows, {u} not answered': 'Anoche: {n} bajas, {u} sin responder', 'Last night: {n} lows, all answered': 'Anoche: {n} bajas, todas respondidas', 'Last night: a low, answered': 'Anoche: una baja, respondida',
    'Lowest {v} at {time}.': 'La más baja: {v} a las {time}.', 'Check that this phone rings for su94r at night (Do Not Disturb lets it through).': 'Revisa que este teléfono suene con su94r de noche (que No molestar lo deje pasar).',
    '🚗 Can I drive?': '🚗 ¿Puedo manejar?', 'the su94r app': 'la app su94r', 'a family phone': 'un teléfono de la familia', 'Checking…': 'Revisando…',
    'Alert check': 'Revisión de alertas', 'Reaches: {list}.': 'Llega a: {list}.', 'nothing yet': 'nada todavía', 'the app on {n} phone(s)': 'la app en {n} teléfono(s)', '{n} Telegram chat(s)': '{n} chat(s) de Telegram',
    'Answered the last drill ({when}): {list}.': 'Respondieron el último simulacro ({when}): {list}.', 'No answer to the last drill yet ({when}).': 'Todavía sin respuesta al último simulacro ({when}).',
    'Phone calls for unanswered lows: on, {n} number(s).': 'Llamadas por bajas sin responder: encendidas, {n} número(s).', 'Phone calls for unanswered lows: set up in su94r Mini (Low alerts → Phone calls).': 'Llamadas por bajas sin responder: se configuran en su94r Mini (Low alerts → Phone calls).',
    // meter, ketones, pills, weight, exercise, export
    'Meter': 'Glucómetro', 'Ketones': 'Cetonas', 'Pill': 'Pastilla', 'Weight': 'Peso', 'Exercise': 'Ejercicio',
    'Meter reading ({u})': 'Lectura del glucómetro ({u})', 'Blood (mmol/L)': 'Sangre (mmol/L)', 'Urine': 'Orina', 'negative': 'negativo', 'trace': 'trazas', 'small': 'pocas', 'moderate': 'moderadas', 'large': 'muchas',
    'Your medicines': 'Tus medicamentos', 'Add your medicines in su94r Mini (Settings → Medicines) to pick them here, or type one:': 'Agrega tus medicamentos en su94r Mini (Settings → Medicines) para elegirlos aquí, o escribe uno:', 'Medicine name': 'Nombre del medicamento',
    'Minutes': 'Minutos', 'walk': 'caminar', 'run': 'correr', 'bike': 'bici', 'swim': 'nadar', 'gym': 'gimnasio', 'sport': 'deporte', 'yoga': 'yoga', 'other': 'otro',
    'Save': 'Guardar', 'Logged on this phone; it sends by itself when back online.': 'Guardado en este teléfono; se envía solo cuando vuelva la conexión.',
    'Meter check': 'Revisión con glucómetro', 'Ketone result': 'Resultado de cetonas', 'meter': 'glucómetro', 'urine': 'orina',
    'Export': 'Exportar', 'A spreadsheet (CSV) of the last 90 days: readings, insulin, carbs, notes, meter readings, ketones, weight, exercise and pills. For a PDF, print the report from the Report tab.': 'Una hoja de cálculo (CSV) de los últimos 90 días: lecturas, insulina, carbohidratos, notas, glucómetro, cetonas, peso, ejercicio y pastillas. Para un PDF, imprime el informe en la pestaña Informe.',
    'Download the spreadsheet': 'Descargar la hoja de cálculo', 'Preparing…': 'Preparando…',
    // lows review, meal timing, travel
    'Lows and their treatment': 'Bajas y su tratamiento', 'Insulin timing and meals': 'Momento de la insulina y comidas',
    'From the last 14 days. It describes; it does not advise.': 'De los últimos 14 días. Describe; no aconseja.',
    'You seem to be in {tz}': 'Parece que estás en {tz}', 'Night hours, reminders and days follow {home} time. Switch them to {tz} time while you are here?': 'Las horas de noche, los recordatorios y los días siguen la hora de {home}. ¿Cambiarlos a la hora de {tz} mientras estás aquí?',
    'Switch to {tz}': 'Cambiar a {tz}', 'Not now': 'Ahora no',
    // medals, supplements
    'Medals': 'Medallas', 'Next': 'Siguiente', 'No medals yet. The first ones come quickly:': 'Todavía no hay medallas. Las primeras llegan rápido:',
    'Medals celebrate habits, worked out from what is logged. Nothing is shared unless you tap Share.': 'Las medallas celebran hábitos, a partir de lo registrado. No se comparte nada a menos que toques Compartir.',
    '3 days in range': '3 días en rango', '7-day in-range streak': 'Racha de 7 días en rango', '14-day in-range streak': 'Racha de 14 días en rango', '30-day in-range streak': 'Racha de 30 días en rango',
    'A week with no lows': 'Una semana sin bajas', '30 days with no lows': '30 días sin bajas',
    '150 active minutes in a week': '150 minutos activos en una semana', '3 active days in a row': '3 días activos seguidos', '7 active days in a row': '7 días activos seguidos', '30 active days in a row': '30 días activos seguidos',
    'Down 1%': 'Bajaste 1%', 'Down 2.5%': 'Bajaste 2.5%', 'Down 5%': 'Bajaste 5%', 'Down 10%': 'Bajaste 10%', 'Held it for 4 weeks': 'Lo mantuviste 4 semanas',
    'Weight milestone': 'Meta de peso', 'Kept the weight off': 'Mantuve mi peso',
    'Meals logged 7 days in a row': 'Comidas registradas 7 días seguidos', 'Sensor checked with a meter': 'Sensor revisado con glucómetro', '30 days with su94r': '30 días con su94r',
    '{have} of {need} days': '{have} de {need} días', '{have} of 150 min this week': '{have} de 150 min esta semana', '{have}% of {need}% down': '{have}% de {need}% menos',
    '{n} times': '{n} veces', 'Earned {date}': 'Ganada el {date}', 'Share': 'Compartir', 'su94r medal': 'Medalla de su94r',
    'I earned a su94r medal: {title} 🏅': 'Gané una medalla en su94r: {title} 🏅', 'Picture saved. Post it from your photos.': 'Imagen guardada. Publícala desde tus fotos.',
    'Could not make the picture.': 'No se pudo crear la imagen.', 'New medal: {title}': 'Nueva medalla: {title}', 'and {n} more': 'y {n} más', 'See medals': 'Ver medallas',
    'Supplements': 'Suplementos', 'Add a supplement': 'Agregar un suplemento', 'Edit supplement': 'Editar suplemento', 'Dose': 'Dosis', 'for example 1 capsule': 'por ejemplo 1 cápsula',
    'for example Vitamin D3': 'por ejemplo Vitamina D3', 'Times (for reminders)': 'Horas (para recordatorios)', 'for example 8:00, 20:00': 'por ejemplo 8:00, 20:00',
    'Runs out on (optional)': 'Se acaba el (opcional)', 'From my Fullscript plan': 'De mi plan de Fullscript', 'Reorder on Fullscript': 'Volver a pedir en Fullscript',
    'None yet. Add what your Fullscript plan (or doctor) says; reminders work like pills.': 'Ninguno todavía. Agrega lo que dice tu plan de Fullscript (o tu médico); los recordatorios funcionan como las pastillas.',
    'An hour after each time, if nothing is logged, a reminder with “Taken”. su94r cannot sign in to Fullscript; reorder there.': 'Una hora después de cada hora, si no se registró nada, un recordatorio con “Tomada”. su94r no puede iniciar sesión en Fullscript; vuelve a pedir allí.',
    'runs out {date}': 'se acaba el {date}', 'Running out soon': 'Se acaban pronto', '{name}: runs out {date}': '{name}: se acaba el {date}', '{name}: ran out {date}': '{name}: se acabó el {date}',
    '{n} g of carbs': '{n} g de carbohidratos', '{n} unit of {k} insulin': '{n} unidad de insulina {k}', '{n} units of {k} insulin': '{n} unidades de insulina {k}', '{n} g carbs': '{n} g carbohidratos',
    // 1-tap install banner
    'Install su94r on this phone': 'Instalar su94r en este teléfono',
    'Install su94r on this iPhone': 'Instalar su94r en este iPhone',
    '1-tap install — no store wait or TestFlight.': 'Instalación en 1 toque — sin espera de tienda ni TestFlight.',
    'Download Android App (APK)': 'Descargar App Android (APK)',
    'Install Web App (1 Tap)': 'Instalar App Web (1 toque)',
    'Get Native iPhone App': 'Obtener App Nativa de iPhone',
    'Instant full-screen app (no TestFlight): tap <b>Share ⬆️</b> → <b>Add to Home Screen</b>.': 'App instantánea en pantalla completa (sin TestFlight): toca <b>Compartir ⬆️</b> → <b>Agregar a inicio</b>.',
    'Tap the downloaded APK to install the full native app with widgets and watch support.': 'Toca el archivo APK descargado para instalar la app nativa completa con widgets y reloj.',
    'Or tap Chrome <b>⋮</b> → <b>Install app</b> for instant home-screen mode.': 'O toca Chrome <b>⋮</b> → <b>Instalar app</b> para modo instantáneo en la pantalla de inicio.',
    'Native iPhone app adds Dynamic Island, widgets and Apple Watch once approved.': 'La app nativa de iPhone agrega Dynamic Island, widgets y Apple Watch cuando esté aprobada.',
    'Want the full native app too?': '¿También quieres la app nativa completa?',
    'Get Native iPhone App (Beta)': 'App Nativa de iPhone (Beta)',
    '1 y': '1 a',
    'All': 'Todo',
    'Loading all saved readings…': 'Cargando todas las lecturas guardadas…',
    'All saved glucose history': 'Todo el historial de glucosa guardado',
    'Saved permanently on this phone: {n} readings (unlimited).': 'Guardado permanentemente en este teléfono: {n} lecturas (sin límite).',
    'Export all on-phone history (CSV)': 'Exportar todo el historial del teléfono (CSV)',
    'IN RANGE': 'EN RANGO',
    'HIGH': 'ALTA',
    'LOW': 'BAJA',
    'URGENT LOW': 'BAJA URGENTE',
    'STALE': 'SIN SEÑAL',
    'Glucose Trend': 'Tendencia de Glucosa',
    'Est. IOB': 'IOB Est.',
    '~30m Estimate': 'Est. ~30m',
    'TIR': 'TIR',
    'Avg': 'Prom.',
    'Active rapid': 'Rápida activa',
    'Parents & legal guardians (18+) can be the main account holder for their diabetic child\'s sensor & device (children under 13 never create their own account).': 'Padres y tutores legales (18+) pueden ser los titulares principales del sensor y dispositivo de su hijo/a con diabetes (menores de 13 nunca crean cuenta propia).',
  };
  const S = {
    me: null, live: null, liveAt: 0, online: true, recent: null,
    tab: store.get(K.tab) || 'now', pid: store.get(K.pid), range: Number(store.get(K.range)) || 6,
    days: (() => { const v = store.get(K.days); return v !== null && !Number.isNaN(Number(v)) ? Number(v) : 14; })(), hist: {}, report: {}, extras: null, dayView: null,
    log: { kind: 'rapid', amount: 0, ago: 0, meal: null }, installEvt: null, justLinked: false,
    pendingAck: null, treatGrams: null, meals: null, food: null, scan: null, note: { tags: [], text: '' },
    chk: { ketone: 'blood', label: '', value: '', act: 'walk' }, medsList: null,
    lang: store.get(K.lang) || (/^es/i.test(navigator.language || '') ? 'es' : 'en'),
  };
  /** The text in this phone's language, with {name} filled in. */
  function t(en, v) {
    let s = (S.lang === 'es' && ES[en]) || en;
    if (v) s = s.replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? v[k] : m));
    return s;
  }
  const LOC = () => (S.lang === 'es' ? 'es-US' : undefined);
  const KIND = () => ({ rapid: t('rapid'), short: t('regular'), intermediate: 'NPH', basal: t('long-acting'), mix: t('pre-mixed') });
  const SOURCE = () => ({ phone: t('phone'), extension: 'su94r Mini', alexa: 'Alexa', telegram: 'Telegram' });
  const ARROW_WORD = () => ['', t('falling fast'), t('falling'), t('steady'), t('rising'), t('rising fast')];

  // ---------- helpers ----------
  const fmt = (mg, units) => (mg < 40 ? 'LO' : mg > 400 ? 'HI' : units === 'mmol/L' ? (mg / 18.0182).toFixed(1) : String(Math.round(mg)));
  const fmtDelta = (d, units) => (d == null ? '' : (d < 0 ? '−' : '+') + (units === 'mmol/L' ? Math.abs(d / 18.0182).toFixed(1) : Math.abs(Math.round(d))));
  const clock = (ms) => new Date(ms).toLocaleTimeString(LOC(), { hour: 'numeric', minute: '2-digit' });
  const dateKey = (ms) => new Date(ms).toDateString();
  function dayLabel(ms) {
    const k = dateKey(ms);
    if (k === dateKey(Date.now())) return t('Today');
    if (k === dateKey(Date.now() - DAY)) return t('Yesterday');
    return new Date(ms).toLocaleDateString(LOC(), { weekday: 'short', month: 'short', day: 'numeric' });
  }
  function ago(ms) {
    const m = Math.round((Date.now() - ms) / MIN);
    if (m < 1) return t('just now');
    if (m < 60) return t('{m} min ago', { m });
    return t('{h} h {m} min ago', { h: Math.floor(m / 60), m: m % 60 });
  }
  const what = (kind, amount) => (kind === 'carbs' ? t('{n} g of carbs', { n: amount }) : t(amount === 1 ? '{n} unit of {k} insulin' : '{n} units of {k} insulin', { n: amount, k: KIND()[kind] }));
  const short = (e) => (e.type === 'meal' ? (e.amount ? t('{n} g carbs', { n: e.amount }) : t('meal')) : (e.amount ? e.amount + ' u ' : '') + (KIND()[e.kind] || e.kind || t('insulin')));
  const card = (inner, cls) => '<section class="card' + (cls ? ' ' + cls : '') + '">' + inner + '</section>';
  const main = (html) => { $('main').innerHTML = html; };

  function fromB64u(s) {
    const str = String(s).replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(str + '='.repeat((4 - (str.length % 4)) % 4));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  }

  async function api(path, opts) {
    const o = opts || {};
    const res = await fetch('/' + path, {
      method: o.method || 'GET', cache: 'no-store',
      headers: Object.assign({ Authorization: 'Bearer ' + store.get(K.token), 'X-Su94r-Lang': S.lang }, o.body ? { 'Content-Type': 'application/json' } : {}),
      body: o.body ? JSON.stringify(o.body) : undefined,
    });
    const j = await res.json().catch(() => ({}));
    if (res.status === 401) { unlinked(); throw new Error(t('This phone is no longer linked.')); }
    if (!res.ok) throw new Error(j.error || t('The server answered {s}.', { s: res.status }));
    return j;
  }

  /** The page's fixed words (tab names) and its language. */
  function chrome() {
    document.documentElement.lang = S.lang;
    document.querySelectorAll('#tabs button').forEach((b) => {
      const span = b.querySelector('span');
      if (span) span.textContent = t({ now: 'Now', history: 'History', log: 'Log', report: 'Report', more: 'More' }[b.dataset.tab]);
    });
  }

  // ---------- people ----------
  function people() { return (S.me && S.me.people) || []; }
  function cur() {
    const list = people();
    let i = list.findIndex((p) => p.pid === S.pid);
    if (i < 0) i = 0;
    const live = S.live && S.live.people ? S.live.people[i] : null;
    const info = list[i] || (live ? { pid: '', name: live.name, units: live.units, low: live.low, high: live.high } : null);
    return { i, info, live, pid: info ? info.pid : '' };
  }
  function renderPeople() {
    const list = people();
    const el = $('people');
    el.hidden = list.length < 2;
    if (list.length < 2) return;
    const me = cur();
    el.innerHTML = list.map((p) => '<button class="chip" data-pid="' + esc(p.pid) + '" aria-pressed="' + (p.pid === me.pid) + '">' + esc(p.name || t('Person')) + '</button>').join('');
  }

  // ---------- linking ----------
  async function join() {
    const m = /[#&]join=([0-9a-f]{64})/.exec(location.hash || '');
    if (!m) return;
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* fine */ }
    main('<p class="muted">' + t('Linking this phone…') + '</p>');
    const r = await fetch('/share/claim', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invite: m[1] }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) {
      if (store.get(K.token)) return;     // linked before: just carry on
      throw new Error(j.error || t('That code did not work ({s}).', { s: r.status }));
    }
    store.set(K.token, j.token);
    store.set(K.role, j.role || 'me');
    if (j.nsToken) store.set(K.ns, j.nsToken);
    S.justLinked = true;
  }
  function installEnv() {
    const ua = navigator.userAgent || '';
    return {
      standalone: (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true,
      ios: /iphone|ipad|ipod/i.test(ua),
      android: /android/i.test(ua),
    };
  }
  function installBannerHtml() {
    const env = installEnv();
    if (env.standalone || store.get(K.installSkip) === '1') return '';
    if (env.android) {
      return card('<h2>' + t('Install su94r on this phone') + '</h2>' +
        '<p class="small">' + t('1-tap install — no store wait or TestFlight.') + '</p>' +
        '<div class="row">' +
        '<a class="btn" href="' + ANDROID_APK + '" rel="noopener noreferrer">' + t('Download Android App (APK)') + '</a>' +
        (S.installEvt ? '<button class="btn ghost" id="install">' + t('Install Web App (1 Tap)') + '</button>' : '') +
        '<button class="btn ghost" id="installSkip">' + t('Not now') + '</button>' +
        '</div>' +
        (!S.installEvt ? '<p class="note">' + t('Or tap Chrome <b>⋮</b> → <b>Install app</b> for instant home-screen mode.') + '</p>' : ''), 'medalc');
    }
    if (env.ios) {
      return card('<h2>' + t('Install su94r on this iPhone') + '</h2>' +
        '<p class="small">' + t('Instant full-screen app (no TestFlight): tap <b>Share ⬆️</b> → <b>Add to Home Screen</b>.') + '</p>' +
        '<div class="row">' +
        '<a class="btn" href="' + IOS_BETA + '" target="_blank" rel="noopener noreferrer">' + t('Get Native iPhone App (Beta)') + '</a>' +
        '<button class="btn ghost" id="installSkip">' + t('Not now') + '</button>' +
        '</div>' +
        '<p class="note">' + t('Native iPhone app adds Dynamic Island, widgets and Apple Watch once approved.') + '</p>', 'medalc');
    }
    if (S.installEvt) {
      return card('<h2>' + t('Install su94r') + '</h2>' +
        '<p class="small">' + t('Put su94r on the home screen like any app.') + '</p>' +
        '<div class="row"><button class="btn" id="install">' + t('Install su94r') + '</button><button class="btn ghost" id="installSkip">' + t('Not now') + '</button></div>', 'medalc');
    }
    return '';
  }
  function installMoreHtml() {
    const env = installEnv();
    if (env.standalone) {
      const nativeBtn = env.android
        ? '<p class="small muted" style="margin-top:8px">' + t('Want the full native app too?') + '</p><p><a class="btn ghost" href="' + ANDROID_APK + '" rel="noopener noreferrer">' + t('Download Android App (APK)') + '</a></p>'
        : env.ios
          ? '<p class="small muted" style="margin-top:8px">' + t('Want the full native app too?') + '</p><p><a class="btn ghost" href="' + IOS_BETA + '" target="_blank" rel="noopener noreferrer">' + t('Get Native iPhone App (Beta)') + '</a></p>'
          : '';
      return '<p>' + t('Installed. Open su94r from the home screen.') + '</p>' + nativeBtn;
    }
    if (env.android) {
      return '<p>' + t('1-tap install — no store wait or TestFlight.') + '</p>' +
        '<div class="row">' +
        '<a class="btn" href="' + ANDROID_APK + '" rel="noopener noreferrer">' + t('Download Android App (APK)') + '</a>' +
        (S.installEvt ? '<button class="btn ghost" id="install">' + t('Install Web App (1 Tap)') + '</button>' : '') +
        '</div>' +
        '<p class="note">' + t('Tap the downloaded APK to install the full native app with widgets and watch support.') +
        (!S.installEvt ? ' ' + t('Or tap Chrome <b>⋮</b> → <b>Install app</b> for instant home-screen mode.') : '') + '</p>';
    }
    if (env.ios) {
      return '<p>' + t('Instant full-screen app (no TestFlight): tap <b>Share ⬆️</b> → <b>Add to Home Screen</b>.') + '</p>' +
        '<div class="row"><a class="btn" href="' + IOS_BETA + '" target="_blank" rel="noopener noreferrer">' + t('Get Native iPhone App (Beta)') + '</a></div>' +
        '<p class="note">' + t('Native iPhone app adds Dynamic Island, widgets and Apple Watch once approved.') + '</p>';
    }
    return S.installEvt
      ? '<p>' + t('Put su94r on the home screen like any app.') + '</p><button class="btn" id="install">' + t('Install su94r') + '</button>'
      : '<p>' + t('In Chrome tap <b>⋮</b>, then <b>Install app</b> or <b>Add to Home screen</b>.') + '</p>';
  }
  function welcome(problem) {
    $('tabs').hidden = true;
    $('people').hidden = true;
    $('st').textContent = '';
    const env = installEnv();
    const directBtn = env.android
      ? '<p style="margin-top:14px"><a class="btn" href="' + ANDROID_APK + '" rel="noopener noreferrer">' + t('Download Android App (APK)') + '</a></p>'
      : env.ios
        ? '<p style="margin-top:14px"><a class="btn ghost" href="' + IOS_BETA + '" target="_blank" rel="noopener noreferrer">' + t('Get Native iPhone App (Beta)') + '</a></p>'
        : '';
    main('<div class="welcome"><img src="/app/icon-192.png" alt=""><h2>' + t('su94r on this phone') + '</h2>' +
      (problem ? '<div class="banner stale">' + esc(problem) + '</div>' : '') +
      '<p>' + t('Live glucose, history, logging and your 14-day report, with every computer off.') + '</p>' +
      '<ol><li>' + t('On your computer open <b>su94r Mini → Health vault → Share to another phone</b>.') + '</li>' +
      '<li>' + t('Press <b>My other phone</b> (or <b>A family member\'s phone</b>).') + '</li>' +
      '<li>' + t('Scan the code with this phone\'s camera and open the link.') + '</li></ol>' +
      directBtn +
      '<p class="muted small">' + t('Parents & legal guardians (18+) can be the main account holder for their diabetic child\'s sensor & device (children under 13 never create their own account).') + '</p>' +
      '<p class="muted small">' + t('Linked before on this phone\'s /tv page? Open this app in that same browser.') + '</p>' +
      '<div class="segm" role="group" aria-label="Language" style="max-width:260px;margin:16px auto 0"><button data-lang="en" aria-pressed="' + (S.lang === 'en') + '">English</button><button data-lang="es" aria-pressed="' + (S.lang === 'es') + '">Español</button></div></div>');
  }
  function unlinked() {
    [K.token, K.role, K.ns, K.last, K.me].forEach((k) => store.del(k));
    welcome(t('This phone was removed in su94r Mini, so it no longer shows the glucose. Scan a new code to link it again.'));
  }

  // ---------- data ----------
  async function refreshLive() {
    if (!store.get(K.token)) return;
    try {
      const j = await api('screen/data');
      S.live = j; S.liveAt = Date.now(); S.online = true;
      store.set(K.last, JSON.stringify(j));
      // Permanently archive every live reading in unlimited on-phone IndexedDB.
      const list = Array.isArray(j.people) && j.people.length ? j.people : [j];
      list.forEach((p) => {
        const pid = p.pid || p.patientId || (S.me && S.me.people && S.me.people[0] && S.me.people[0].pid) || 'default';
        const pts = Array.isArray(p.history) ? p.history.slice() : [];
        if (p.latest && Number.isFinite(p.latest.t) && Number.isFinite(p.latest.mg)) pts.push([p.latest.t, p.latest.mg]);
        if (pts.length) phoneDb.merge(pid, pts).catch(() => {});
      });
    } catch (e) {
      if (!store.get(K.token)) return;
      S.online = false;
      if (!S.live) S.live = readJson(K.last);
    }
    status();
    if (S.tab === 'now') renderNow();
  }
  async function refreshRecent() {
    if (!store.get(K.token)) return;
    try { S.recent = await api('app/recent'); if ((readJson(K.queue) || []).length && !flushing) setTimeout(flushQueue, 0); } catch (e) { /* keep the last */ }
    if (S.tab === 'now') renderNow();
  }
  function status() {
    const el = $('st');
    if (!S.live) { el.textContent = ''; return; }
    el.innerHTML = S.online
      ? '<span class="dot"></span>' + esc(t('Updated {ago}', { ago: ago(S.live.at || S.liveAt) }))
      : '<span class="dot off"></span>' + esc(t('Offline · last {time}', { time: clock(S.live.at || S.liveAt) }));
  }

  // ---------- the graph ----------
  function chart(o) {
    const w = 640, h = o.h || 280, pl = 44, pr = 10, pt = 14, pb = 32;
    const from = o.from, to = o.to, low = o.low || 70, high = o.high || 180, units = o.units;
    const pts = o.pts.filter((p) => p[0] >= from && p[0] <= to);
    const est = o.est;
    const vals = pts.map((p) => p[1]);
    if (est) [est.h30, est.h60].forEach((q) => { if (q) vals.push(q.hi); });
    const top = Math.min(400, Math.max(250, Math.ceil(Math.max(high + 20, ...vals) / 50) * 50));
    const bot = 40;
    const X = (ms) => pl + ((ms - from) / (to - from)) * (w - pl - pr);
    const Y = (v) => pt + (1 - (Math.min(top, Math.max(bot, v)) - bot) / (top - bot)) * (h - pt - pb);
    let s = '<svg class="g" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(o.label || t('Glucose graph')) + '">';
    s += '<rect x="' + pl + '" y="' + Y(high) + '" width="' + (w - pl - pr) + '" height="' + (Y(low) - Y(high)) + '" style="fill:var(--band)"/>';
    [low, high].forEach((v) => {
      s += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" style="stroke:var(--line)" stroke-dasharray="4 4"/>';
      s += '<text x="0" y="' + (Y(v) + 4) + '">' + fmt(v, units) + '</text>';
    });
    // Time ticks
    const span = to - from;
    const steps = [[3 * HOUR + 1, 30 * MIN], [6 * HOUR + 1, HOUR], [12 * HOUR + 1, 2 * HOUR], [DAY + 1, 3 * HOUR], [3 * DAY + 1, 12 * HOUR], [15 * DAY, DAY], [Infinity, 7 * DAY]];
    const step = steps.find((x) => span <= x[0])[1];
    const t0 = new Date(from); t0.setMinutes(0, 0, 0);
    if (step >= DAY) t0.setHours(0);
    for (let ms = t0.getTime(); ms <= to; ms += step) {
      if (ms < from) continue;
      const lab = step >= DAY ? new Date(ms).toLocaleDateString(LOC(), step >= 7 * DAY ? { month: 'short', day: 'numeric' } : { weekday: 'short' })
        : step >= 12 * HOUR ? new Date(ms).toLocaleString(LOC(), { weekday: 'short', hour: 'numeric' }) : new Date(ms).toLocaleTimeString(LOC(), { hour: 'numeric', minute: step < HOUR ? '2-digit' : undefined });
      s += '<line x1="' + X(ms) + '" x2="' + X(ms) + '" y1="' + pt + '" y2="' + (h - pb) + '" style="stroke:var(--soft)"/>';
      s += '<text x="' + X(ms) + '" y="' + (h - 6) + '" text-anchor="middle">' + esc(lab) + '</text>';
    }
    // The readings: one line, broken where readings are missing.
    const gap = Math.max(25 * MIN, span / 60);
    let d = '';
    pts.forEach((p, k) => { d += (k === 0 || p[0] - pts[k - 1][0] > gap ? 'M' : 'L') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); });
    if (d) s += '<path d="' + d + '" fill="none" style="stroke:var(--line-c)" stroke-width="' + (pts.length > 400 ? 1.2 : 2.2) + '" stroke-linejoin="round"/>';
    if (pts.length <= 300) {
      pts.forEach((p) => {
        const c = p[1] < low ? 'var(--l)' : p[1] > high ? 'var(--h)' : 'var(--in)';
        s += '<circle cx="' + X(p[0]).toFixed(1) + '" cy="' + Y(p[1]).toFixed(1) + '" r="' + (pts.length > 120 ? 1.8 : 3) + '" style="fill:' + c + '"/>';
      });
    }
    // The learner's estimate: a fan from the latest reading.
    if (est && o.last) {
      const a = o.last, q30 = est.h30, q60 = est.h60;
      const P = [[a.t, a.mg, a.mg, a.mg]];
      if (q30) P.push([a.t + 30 * MIN, q30.mg, q30.lo, q30.hi]);
      if (q60) P.push([a.t + 60 * MIN, q60.mg, q60.lo, q60.hi]);
      const upper = P.map((q) => X(q[0]).toFixed(1) + ',' + Y(q[3]).toFixed(1)).join(' ');
      const lower = P.slice().reverse().map((q) => X(q[0]).toFixed(1) + ',' + Y(q[2]).toFixed(1)).join(' ');
      s += '<polygon points="' + upper + ' ' + lower + '" style="fill:var(--accent)" fill-opacity=".15"/>';
      s += '<polyline points="' + P.map((q) => X(q[0]).toFixed(1) + ',' + Y(q[1]).toFixed(1)).join(' ') + '" fill="none" style="stroke:var(--accent)" stroke-width="2" stroke-dasharray="5 4"/>';
    }
    if (to > Date.now() - MIN && from < Date.now()) s += '<line x1="' + X(Date.now()) + '" x2="' + X(Date.now()) + '" y1="' + pt + '" y2="' + (h - pb) + '" style="stroke:var(--muted)" stroke-dasharray="2 3"/>';
    // Meter readings (a dark dot with a light ring)
    (o.meters || []).filter((m) => m.t >= from && m.t <= to).forEach((m) => {
      s += '<circle cx="' + X(m.t).toFixed(1) + '" cy="' + Y(m.value).toFixed(1) + '" r="7" style="fill:var(--fg);stroke:var(--card)" stroke-width="3"><title>' + esc(t('Meter') + ' ' + fmt(m.value, units)) + '</title></circle>';
    });
    // Notes (a small diamond under the carbs)
    (o.notes || []).filter((n) => n.t >= from && n.t <= to).forEach((n) => {
      const x = X(n.t), y = pt + 28;
      s += '<rect x="' + (x - 5).toFixed(1) + '" y="' + (y - 5) + '" width="10" height="10" transform="rotate(45 ' + x.toFixed(1) + ' ' + y + ')" style="fill:var(--muted)"><title>' + esc(noteLine(n)) + '</title></rect>';
    });
    // Logged insulin (bottom) and carbs (top)
    (o.events || []).filter((e) => e.t >= from && e.t <= to).forEach((e) => {
      const x = X(e.t).toFixed(1);
      if (e.type === 'meal') s += '<circle cx="' + x + '" cy="' + (pt + 9) + '" r="8" style="fill:var(--h)"/><text x="' + (Number(x) + 11) + '" y="' + (pt + 16) + '">' + (e.amount ? e.amount + 'g' : '') + '</text>';
      else s += '<path d="M' + x + ' ' + (h - pb - 18) + ' l8 14 h-16z" style="fill:var(--accent)"/><text x="' + (Number(x) + 10) + '" y="' + (h - pb - 5) + '">' + (e.amount ? e.amount + 'u' : '') + '</text>';
    });
    return s + '</svg>';
  }
  const TAGS = () => [['exercise', t('Exercise')], ['stress', t('Stress')], ['sick', t('Sick')], ['alcohol', t('Alcohol')], ['period', t('Period')], ['travel', t('Travel')], ['eating-out', t('Eating out')]];
  const tagWord = (k) => (TAGS().find((x) => x[0] === k) || [k, k])[1];
  const noteLine = (n) => [n.text, (n.tags || []).map(tagWord).join(', ')].filter(Boolean).join(' · ');
  const legend = () => '<div class="legend"><span><i style="background:var(--in)"></i>' + t('in range') + '</span><span><i style="background:var(--l)"></i>' + t('low') + '</span><span><i style="background:var(--h)"></i>' + t('high') + '</span><span><i style="background:var(--accent)"></i>' + t('insulin') + '</span><span><i style="background:var(--h);border-radius:50%"></i>' + t('carbs') + '</span><span><i style="background:var(--muted);transform:rotate(45deg) scale(.8)"></i>' + t('note') + '</span></div>';

  // ---------- Now ----------
  function renderNow() {
    const c = cur();
    const L = c.live;
    if (!L) { main(card(S.online ? '<p class="muted">' + t('Waiting for the first reading…') + '</p>' : '<p class="muted">' + t('Offline, and no reading saved on this phone yet.') + '</p>')); return; }
    const l = L.latest, units = L.units, now = Date.now();
    const mins = l ? Math.round((now - l.t) / MIN) : null;
    const stale = !l || mins > 15;
    const state = stale ? 'stale' : l.mg < 55 ? 'urgent' : l.mg < L.low ? 'low' : l.mg > L.high ? 'high' : 'in';
    const hist = (L.history || []).slice();
    if (l && (!hist.length || hist[hist.length - 1][0] < l.t - MIN)) hist.push([l.t, l.mg]);
    let delta = null;
    if (l) { const ref = hist.filter((p) => Math.abs(p[0] - (l.t - 15 * MIN)) <= 8 * MIN).sort((a, b) => Math.abs(a[0] - (l.t - 15 * MIN)) - Math.abs(b[0] - (l.t - 15 * MIN)))[0]; if (ref) delta = l.mg - ref[1]; }
    const est = S.recent && S.recent.estimates ? S.recent.estimates[c.pid] : null;
    const events = S.recent ? S.recent.events.filter((e) => !c.pid || e.p === c.pid) : [];
    const from = now - S.range * HOUR;
    const to = est ? now + 65 * MIN : now + 5 * MIN;
    let html = '';
    if (!S.online) html += '<div class="banner off">' + t('Offline · showing the last reading this phone saw') + '</div>';
    if (S.pendingAck) html += card('<h2>' + t('A low alert is waiting') + '</h2><p>' + t('Tap once it is handled; the reminders stop.') + '</p><button class="btn wide" id="ackBtn">' + t('I\'m OK') + '</button>');
    const lowNow = l && !stale && l.mg < L.low;
    if (!lowNow && !S.pendingAck) html += installBannerHtml();
    const ep = S.recent && S.recent.lows ? S.recent.lows[c.pid] : null;
    const tr = S.recent && S.recent.treating ? S.recent.treating[c.pid] : null;
    const plan = (S.recent && S.recent.plan) || { grams: 15, minutes: 15, text: '' };
    if (tr && !tr.done) {
      const left = Math.max(0, Math.round((tr.recheckAt - now) / MIN));
      html += card('<h2>' + esc(t('Treating: {g} g at {time}', { g: tr.grams, time: clock(tr.t) })) + '</h2><p>' + esc(left ? t('Recheck at {time}, in {n} min.', { time: clock(tr.recheckAt), n: left }) : t('Time to recheck.')) + (tr.by ? ' <span class="muted">' + esc(t('Logged on {who}.', { who: tr.by })) + '</span>' : '') + '</p><p class="note">' + t('su94r tells you at the recheck where it went. Still low, the reminders start again.') + '</p>');
    } else if ((lowNow || (ep && !ep.acked)) && S.me && S.me.canLog) {
      const g = S.treatGrams || plan.grams;
      html += card('<h2>' + t('Treat the low') + '</h2>' + (plan.text ? '<p>' + esc(t('Your plan: {plan}', { plan: plan.text })) + '</p>' : '') +
        '<div class="quick" style="justify-content:flex-start">' + [10, 15, 20, 30].concat([10, 15, 20, 30].indexOf(plan.grams) < 0 ? [plan.grams] : []).sort((a, b) => a - b).map((x) => '<button data-treat-g="' + x + '"' + (x === g ? ' style="background:var(--fg);color:var(--bg);border-color:var(--fg)"' : '') + '>' + x + ' g</button>').join('') + '</div>' +
        '<button class="btn wide" id="treatBtn" data-g="' + g + '">' + esc(t('I treated it with {g} g', { g })) + '</button><p class="note">' + esc(t('Logs the carbs, stops the reminders, and rechecks in {n} min.', { n: plan.minutes })) + '</p>');
    }
    const cov = S.cover && (S.me && S.me.role === 'me') ? S.cover : null;
    if (cov && cov.state === 'none') html += card('<h2>' + t('Your low alerts reach no phone') + '</h2><p>' + t('A low at night would ring nowhere. Turn on alerts on this phone, then run a drill.') + '</p><div class="row"><button class="btn" id="pushOn">' + t('Ring for lows on this phone') + '</button><button class="btn ghost" id="drillBtn">' + t('Run an alert drill') + '</button></div>', 'warnc');
    else if (cov && cov.state === 'untested') html += card('<h2>' + t('Alerts not tested yet') + '</h2><p class="small">' + t('Run a drill: su94r sends a test to every channel and records which ones reached you.') + '</p><button class="btn ghost" id="drillBtn">' + t('Run an alert drill') + '</button>');
    const here = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return ''; } })();
    const home = S.recent && S.recent.tz;
    const skipTz = store.get(K.tzSkip) || '';
    if (S.me && S.me.role === 'me' && home && here && here !== home && skipTz !== here + '|' + new Date().toDateString()) {
      const nice = (z) => z.split('/').pop().replace(/_/g, ' ');
      html += card('<h2>' + esc(t('You seem to be in {tz}', { tz: nice(here) })) + '</h2><p class="small">' + esc(t('Night hours, reminders and days follow {home} time. Switch them to {tz} time while you are here?', { home: nice(home), tz: nice(here) })) + '</p><div class="row"><button class="btn" data-tz="' + esc(here) + '">' + esc(t('Switch to {tz}', { tz: nice(here) })) + '</button><button class="btn ghost" id="tzSkip">' + t('Not now') + '</button></div>');
    }
    // A new medal (medals.js), and supplements running out (supplements.js).
    loadMedals();
    const fresh = newMedals();
    if (fresh.length) {
      const nm = fresh[fresh.length - 1];
      html += card('<h2>' + esc(medalIcon(nm.id) + ' ' + t('New medal: {title}', { title: medalTitle(nm.id) })) + '</h2>' + (fresh.length > 1 ? '<p class="small muted">' + esc(t('and {n} more', { n: fresh.length - 1 })) + '</p>' : '') +
        '<div class="row"><button class="btn" id="medalsSee">' + t('See medals') + '</button>' + (S.medals.data.canShare ? '<button class="btn ghost" data-medal-share="' + esc(nm.id) + '">' + t('Share') + '</button>' : '') + '<button class="btn ghost" id="medalsOk">' + t('Close') + '</button></div>', 'medalc');
    }
    const rf = S.recent && S.recent.refills;
    if (rf && rf.length) {
      html += card('<h2>' + t('Running out soon') + '</h2><ul class="list">' + rf.map((r) => '<li><span>' + esc(t(r.days < 0 ? '{name}: ran out {date}' : '{name}: runs out {date}', { name: r.name, date: medalDate(r.runsOut) })) + '</span></li>').join('') + '</ul>' +
        (rf.some((r) => r.fullscript) ? '<div class="row" style="margin-top:8px"><a class="btn ghost" href="' + FULLSCRIPT + '" target="_blank" rel="noopener noreferrer">' + t('Reorder on Fullscript') + '</a></div>' : ''));
    }
    const mo = S.recent && S.recent.morning;
    if (mo && mo.lows && mo.lows.length && !S.morningSeen) {
      const n = mo.lows.length, u = mo.unanswered;
      const lowest = mo.lows.reduce((a, b) => ((b.lowest || 999) < (a.lowest || 999) ? b : a));
      const head = u ? (u === n ? (n === 1 ? t('Last night: a low, not answered') : t('Last night: {n} lows, none answered', { n })) : t('Last night: {n} lows, {u} not answered', { n, u })) : (n === 1 ? t('Last night: a low, answered') : t('Last night: {n} lows, all answered', { n }));
      html += card('<h2>' + esc(head) + '</h2>' + (lowest.lowest ? '<p>' + esc(t('Lowest {v} at {time}.', { v: fmt(lowest.lowest, L.units) + ' ' + L.units, time: clock(lowest.lowestAt || lowest.since) })) + '</p>' : '') +
        (u ? '<p class="small">' + t('Check that this phone rings for su94r at night (Do Not Disturb lets it through).') + '</p><div class="row"><button class="btn ghost" id="drillBtn">' + t('Run an alert drill') + '</button><button class="btn ghost" id="morningOk">' + t('Close') + '</button></div>' : '<button class="btn ghost" id="morningOk">' + t('Close') + '</button>'), u ? 'warnc' : '');
    }
    const mode = S.recent && S.recent.mode && S.recent.mode.until > now ? S.recent.mode : null;
    if (mode) {
      html += card('<div class="row"><div style="flex:1"><b>' + esc(t(mode.kind === 'exercise' ? '🏃 Exercise mode' : '🤒 Sick-day mode')) + '</b><div class="small muted">' +
        esc(t(mode.kind === 'exercise' ? 'Low soon warns earlier. Ends at {time}.' : 'A check-in every 4 hours while awake. Ends at {time}.', { time: clock(mode.until) })) + '</div></div>' +
        (S.me && S.me.canLog ? '<button class="btn ghost" data-mode="off">' + t('End') + '</button>' : '') + '</div>');
    }
    const winPts = hist.filter((p) => p[0] >= from && p[0] <= now);
    const nowStats = stats(winPts.length ? winPts : hist, L.low || 70, L.high || 180);
    const ringPct = nowStats ? Math.max(0.18, Math.min(1, nowStats.inr)) : 0.84;
    const ringCirc = 490;
    const ringOff = Math.round(ringCirc * (1 - ringPct));
    const gradStops = state === 'low' || state === 'urgent'
      ? ['#FFB4AB', '#FF6B6B', '#E11D48']
      : state === 'high'
        ? ['#FFCF8C', '#F3AE3F', '#D9821E']
        : state === 'stale'
          ? ['#8B949E', '#6E7681', '#484F58']
          : ['#5AF0B3', '#34D399', '#14B8A6'];
    const pillWord = state === 'urgent' ? t('URGENT LOW') : state === 'low' ? t('LOW') : state === 'high' ? t('HIGH') : state === 'stale' ? t('STALE') : t('IN RANGE');
    let hero = '<div class="oura-hero">' +
      '<div class="oura-ring-wrap oura-ring-' + state + '">' +
      '<svg viewBox="0 0 180 180" aria-hidden="true"><defs><linearGradient id="ouraHaloG" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" stop-color="' + gradStops[0] + '"/><stop offset="50%" stop-color="' + gradStops[1] + '"/><stop offset="100%" stop-color="' + gradStops[2] + '"/>' +
      '</linearGradient></defs>' +
      '<circle cx="90" cy="90" r="78" fill="none" stroke="var(--track)" stroke-width="5"/>' +
      '<circle cx="90" cy="90" r="78" fill="none" stroke="url(#ouraHaloG)" stroke-width="6.5" stroke-linecap="round" stroke-dasharray="' + ringCirc + '" stroke-dashoffset="' + ringOff + '"/>' +
      '</svg>' +
      '<div class="oura-ring-center">' +
      '<span class="oura-val">' + (l ? fmt(l.mg, units) : '—') + '</span>' +
      '<span class="oura-unit">' + (l && !stale ? '<span class="a" aria-label="' + esc(ARROW_WORD()[l.trend] || '') + '">' + (ARROW[l.trend] || '') + '</span>' : '') + '<span>' + esc(units) + '</span></span>' +
      '</div></div>' +
      '<div class="oura-meta">' +
      (delta != null ? '<span class="oura-delta">' + esc(fmtDelta(delta, units) + ' ' + units) + '</span>' : '') +
      '<span class="status-pill pill-' + state + '">' + esc(pillWord) + '</span>' +
      '</div>' +
      '<div class="sub">' + (people().length > 1 || (c.info && c.info.name) ? esc(c.info ? c.info.name : '') + ' · ' : '') +
      (l ? esc(ago(l.t)) : t('no reading yet')) + '</div>';
    const goals = S.trend && S.trend.pid === c.pid ? S.trend.goals : null;
    if (goals && goals.streak >= 2) hero += '<div class="sub">' + esc(t('🔥 {n} days in a row at {goal}%+ in range', { n: goals.streak, goal: goals.goal })) + '</div>';
    if (nowStats) {
      hero += '<div class="oura-stats">' +
        '<div><span>' + t('TIR') + '</span><b>' + pct(nowStats.inr) + '</b></div>' +
        '<div><span>' + t('Avg') + '</span><b>' + fmt(nowStats.mean, units) + '</b></div>' +
        '<div><span>' + t('GMI') + '</span><b>' + nowStats.gmi.toFixed(1) + '%</b></div>' +
        '</div>';
    }
    if (l && !stale && l.mg < L.low) hero += '<div class="banner low" style="width:100%">' + esc(t('{what}: below {v} {u}', { what: t(l.mg < 55 ? 'Urgent low' : 'Low'), v: fmt(L.low, units), u: units })) + '</div>';
    if (stale && l) hero += '<div class="banner stale" style="width:100%">' + esc(t('No new reading for {t}. The sensor or the phone running LibreLink may be out of range.', { t: ago(l.t).replace(' ago', '').replace('hace ', '') })) + '</div>';
    hero += '</div>';
    html += card(hero);

    let trendCard = '<div class="card-head"><h2>' + t('Glucose Trend') + '</h2><span>' + esc(fmt(L.low || 70, units) + ' – ' + fmt(L.high || 180, units) + ' ' + units) + '</span></div>';
    const nowNotes = S.recent && S.recent.notes ? S.recent.notes.filter((n) => !c.pid || n.pid === c.pid) : [];
    const nowMeters = S.recent && S.recent.checks ? S.recent.checks.filter((x) => x.kind === 'meter' && (!c.pid || x.pid === c.pid)) : [];
    trendCard += chart({ pts: hist, from, to, low: L.low, high: L.high, units, events, notes: nowNotes, meters: nowMeters, est, last: l, label: t('Glucose for the last {n} hours', { n: S.range }) }) + legend();
    trendCard += '<div class="segm" role="group" aria-label="' + t('Hours shown') + '" style="margin-top:12px">' + [3, 6, 12, 24].map((hh) => '<button data-range="' + hh + '" aria-pressed="' + (S.range === hh) + '">' + hh + ' h</button>').join('') + '</div>';
    html += card(trendCard);

    const io = S.recent && S.recent.iob ? S.recent.iob[c.pid] : null;
    if (io || (est && (est.h30 || est.h60))) {
      const q30 = est && (est.h30 || est.h60);
      html += '<div class="oura-tiles">' +
        '<div class="oura-tile"><span>' + t('Est. IOB') + '</span><b style="color:var(--accent)">' + (io ? esc(io.units + ' u') : '0.0 u') + '</b><small>' + (io && io.last ? esc(clock(io.last.t)) : t('Active rapid')) + '</small></div>' +
        '<div class="oura-tile"><span>' + t('~30m Estimate') + '</span><b style="color:var(--in)">' + (q30 ? esc(fmt(q30.mg, units) + ' ' + units) : '—') + '</b><small>' + (q30 ? esc(fmt(q30.lo, units) + '–' + fmt(q30.hi, units)) : esc(t('Not a reason to dose.'))) + '</small></div>' +
        '</div>';
    }
    if (L.sensorStart) {
      const ends = L.sensorStart + ((S.recent && S.recent.sensorDays) || 14) * DAY;
      const left = ends - now;
      const when = left <= 0 ? t('Sensor has ended')
        : left < DAY && dateKey(ends) === dateKey(now) ? t('Sensor ends today at {time}', { time: clock(ends) })
          : left < 2 * DAY ? t('Sensor ends tomorrow at {time}', { time: clock(ends) })
            : t('Sensor ends in {n} days ({date})', { n: Math.floor(left / DAY), date: new Date(ends).toLocaleDateString(LOC(), { weekday: 'short', month: 'short', day: 'numeric' }) });
      html += '<p class="small" style="text-align:center;color:' + (left < DAY ? 'var(--h)' : 'var(--muted)') + '">' + esc(when) + '</p>';
    }
    html += '<div class="row" style="justify-content:center;margin:4px 0 8px">' +
      (S.me && S.me.canLog && !mode ? '<button class="btn ghost" data-mode-ask="exercise">' + t('Exercise mode') + '</button><button class="btn ghost" data-mode-ask="sick">' + t('Sick day') + '</button>' : '') +
      '<button class="btn ghost" id="driveBtn">' + t('🚗 Can I drive?') + '</button><button class="btn ghost" id="bedBtn">' + t('Bedside screen') + '</button></div>';
    main(html);
  }

  // ---------- History ----------
  function stats(pts, low, high) {
    const n = pts.length;
    if (!n) return null;
    let vl = 0, lo = 0, inr = 0, hi = 0, vh = 0, sum = 0, lows = 0, inLow = false, min = Infinity, max = -Infinity;
    pts.forEach((p) => {
      const v = p[1];
      sum += v; min = Math.min(min, v); max = Math.max(max, v);
      if (v < 54) vl++; else if (v < low) lo++; else if (v <= high) inr++; else if (v <= 250) hi++; else vh++;
      if (v < low && !inLow) { lows++; inLow = true; } else if (v >= low) inLow = false;
    });
    const slots = new Set(pts.map((p) => Math.floor(p[0] / (15 * MIN))));
    const mean = sum / n;
    return { n, vl: vl / n, lo: lo / n, inr: inr / n, hi: hi / n, vh: vh / n, mean, gmi: 3.31 + 0.02392 * mean, lows, min, max, slots: slots.size };
  }
  const pct = (x) => Math.round(x * 100) + '%';
  const rangeBar = (s) => '<div class="bar" aria-label="' + pct(s.inr) + ' ' + t('in range') + '">' + [['b-vl', s.vl], ['b-l', s.lo], ['b-in', s.inr], ['b-h', s.hi], ['b-vh', s.vh]].map((a) => '<span class="' + a[0] + '" style="width:' + (a[1] * 100).toFixed(1) + '%"></span>').join('') + '</div>';
  const kv = (pairs) => '<div class="kv">' + pairs.map((p) => '<div><b>' + p[0] + '</b><span>' + p[1] + '</span></div>').join('') + '</div>';

  async function exportLocalCsv() {
    const c = cur();
    const pts = await phoneDb.load(c.pid || 'default');
    if (!pts.length) { toast(t('No readings saved on this phone yet.')); return; }
    const rows = ['timestamp_iso,timestamp_ms,mg_dl'];
    pts.forEach((p) => rows.push(new Date(p[0]).toISOString() + ',' + Math.round(p[0]) + ',' + p[1]));
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'su94r-unlimited-history-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  async function renderHistory() {
    const c = cur();
    const days = S.days;
    const reqDays = days === 0 || days > 90 ? 90 : days;
    const dayLabelBtn = (d) => (d === 1 ? t('1 day') : d === 365 ? t('1 y') : d === 0 ? t('All') : t('{n} d', { n: d }));
    let html = '<div class="segm" role="group" aria-label="' + t('Days shown') + '" style="margin-bottom:12px">' + [1, 7, 14, 30, 90, 365, 0].map((d) => '<button data-days="' + d + '" aria-pressed="' + (days === d) + '">' + dayLabelBtn(d) + '</button>').join('') + '</div>';
    const cached = S.hist[reqDays];
    if (!cached || Date.now() - cached.at > 5 * MIN) {
      main(html + card('<p class="muted">' + (days === 0 ? t('Loading all saved readings…') : days === 1 ? t('Loading 1 day of readings…') : t('Loading {n} days of readings…', { n: days })) + '</p>'));
      try {
        const [data, nts] = await Promise.all([api('app/history?days=' + reqDays), api('app/notes?days=' + reqDays).catch(() => ({ notes: [] }))]);
        S.hist[reqDays] = { at: Date.now(), data, notes: nts.notes || [] };
        if (data && data.points) {
          for (const [pid, list] of Object.entries(data.points)) {
            if (Array.isArray(list) && list.length) await phoneDb.merge(pid, list);
          }
        }
      } catch (e) {
        if (!S.hist[reqDays]) S.hist[reqDays] = { at: Date.now(), data: { points: {} }, notes: [] };
      }
      if (S.tab !== 'history' || S.days !== days) return;
    }
    const info = c.info || {};
    const low = info.low || 70, high = info.high || 180, units = info.units || 'mg/dL';
    const srvPts = ((S.hist[reqDays] && S.hist[reqDays].data && S.hist[reqDays].data.points && S.hist[reqDays].data.points[c.pid]) || []);
    const allLocalPts = await phoneDb.merge(c.pid || 'default', srvPts);
    if (S.tab !== 'history' || S.days !== days) return;
    const now = Date.now();
    const from = days === 0 ? (allLocalPts.length ? allLocalPts[0][0] : now - 14 * DAY) : now - days * DAY;
    const pts = days === 0 ? allLocalPts : allLocalPts.filter((p) => p[0] >= from);
    const spanDays = Math.max(1, days === 0 ? Math.ceil((now - from) / DAY) : days);
    if (!pts.length) { main(html + card('<p class="muted">' + t('The server has no readings for this period yet. It saves every reading from now on, and su94r Mini on your computer copies its own history once.') + '</p>')); return; }
    const events = S.recent ? S.recent.events.filter((e) => !c.pid || e.p === c.pid) : [];
    const histNotes = ((S.hist[reqDays] && S.hist[reqDays].notes) || []).filter((n) => !c.pid || n.pid === c.pid);
    if (S.dayView) {
      const start = new Date(S.dayView); start.setHours(0, 0, 0, 0);
      const end = Math.min(now, start.getTime() + DAY);
      const dp = pts.filter((p) => p[0] >= start.getTime() && p[0] < end);
      const s = stats(dp, low, high);
      html += card('<div class="row"><button class="btn ghost" data-back="1">' + t('‹ Back') + '</button><h2 style="margin:0">' + esc(dayLabel(start.getTime())) + '</h2></div>' +
        (s ? kv([[pct(s.inr), t('in range')], [fmt(s.mean, units), t('average')], [fmt(s.min, units), t('lowest')], [fmt(s.max, units), t('highest')]]) : '') +
        chart({ pts: dp, from: start.getTime(), to: start.getTime() + DAY, low, high, units, events, notes: histNotes, label: t('Glucose on {day}', { day: dayLabel(start.getTime()) }) }) + legend());
      main(html);
      return;
    }
    await loadTrend();
    if (S.tab !== 'history' || S.days !== days || S.dayView) return;
    const s = stats(pts, low, high);
    const coverage = Math.min(1, s.slots / (spanDays * 96));
    const trendHtml = trendCards();
    html += card(kv([[pct(s.inr), t('in range')], [fmt(s.mean, units), t('average')], [s.gmi.toFixed(1) + '%', t('GMI')], [s.lows, t('lows')]]) +
      '<div style="margin-top:12px">' + rangeBar(s) + '</div>' +
      '<p class="muted small" style="margin:6px 0 0">' + esc(t('{b} below · {a} above · readings for {c} of the time', { b: pct(s.vl + s.lo), a: pct(s.hi + s.vh), c: pct(coverage) })) + '</p>' +
      chart({ pts, from, to: now, low, high, units, events: spanDays <= 2 ? events : [], notes: spanDays <= 7 ? histNotes : [], label: days === 0 ? t('All saved glucose history') : t('Glucose for the last {n} days', { n: days }) }) +
      '<p class="note">' + esc(t('Saved permanently on this phone: {n} readings (unlimited).', { n: allLocalPts.length })) + '</p>' +
      '<p style="margin:8px 0 0"><button class="btn ghost" id="exportLocalBtn">' + t('Export all on-phone history (CSV)') + '</button></p>' +
      (coverage < 0.7 ? '<p class="note">' + esc(t('The server has readings from {day}. Each day fills in more; su94r Mini on your computer also copies the history it has kept.', { day: dayLabel(pts[0][0]) })) + '</p>' : ''));
    if (spanDays >= 7) {
      const pr = S.patterns && S.patterns.pid === c.pid && S.patterns.lang === S.lang && Date.now() - S.patterns.at < 10 * MIN ? S.patterns : null;
      if (pr) html += card('<h2>' + t('Patterns') + '</h2>' + (pr.data.patterns.length ? '<ul class="pat">' + pr.data.patterns.map((p) => '<li>' + esc(p.text) + '</li>').join('') + '</ul><p class="note">' + t('From the last 14 days. It describes what repeated; it does not advise.') + '</p>' : '<p class="muted">' + esc(pr.data.note || t('No clear patterns yet.')) + '</p>'));
      else { const lang = S.lang; api('app/patterns?pid=' + encodeURIComponent(c.pid)).then((data) => { S.patterns = { pid: c.pid, lang, at: Date.now(), data }; if (S.tab === 'history' && !S.dayView) renderHistory(); }).catch(() => {}); }
    }
    if (spanDays >= 7) {
      const ins = S.insights && S.insights.pid === c.pid && S.insights.lang === S.lang && Date.now() - S.insights.at < 10 * MIN ? S.insights : null;
      if (ins) html += card('<h2>' + t('Lows and their treatment') + '</h2>' + ins.data.lows.lines.map((x) => '<p class="small">' + esc(x) + '</p>').join('') +
        '<h2 style="margin-top:14px">' + t('Insulin timing and meals') + '</h2>' + ins.data.timing.lines.map((x) => '<p class="small">' + esc(x) + '</p>').join('') + '<p class="note">' + t('From the last 14 days. It describes; it does not advise.') + '</p>');
      else { const lang = S.lang; api('app/insights?pid=' + encodeURIComponent(c.pid)).then((data) => { S.insights = { pid: c.pid, lang, at: Date.now(), data }; if (S.tab === 'history' && !S.dayView) renderHistory(); }).catch(() => {}); }
    }
    html += trendHtml + medalsCard();
    if (spanDays > 1) {
      const byDay = new Map();
      pts.forEach((p) => { const k = dateKey(p[0]); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(p); });
      const rows = Array.from(byDay.entries()).reverse().map((e) => {
        const ds = stats(e[1], low, high);
        return '<li><button data-day="' + esc(e[0]) + '">' + esc(dayLabel(e[1][0][0])) + '</button>' + rangeBar(ds) + '<span class="muted">' + pct(ds.inr) + ' · ' + fmt(ds.mean, units) + '</span></li>';
      }).join('');
      html += card('<h2>' + t('Day by day') + '</h2><ul class="days">' + rows + '</ul><p class="note">' + t('Tap a day to see it.') + '</p>');
    }
    main(html);
  }

  // ---------- Log ----------
  function recentList(editable) {
    const c = cur();
    const when = (ms) => esc(dateKey(ms) === dateKey(Date.now()) ? clock(ms) : dayLabel(ms) + ' ' + clock(ms));
    const items = (S.recent ? S.recent.events.filter((e) => !c.pid || e.p === c.pid) : []).map((e) => ({ t: e.t, e }))
      .concat((S.recent && S.recent.notes ? S.recent.notes.filter((n) => !c.pid || n.pid === c.pid) : []).map((n) => ({ t: n.t, n })))
      .concat((S.recent && S.recent.checks ? S.recent.checks.filter((x) => !c.pid || x.pid === c.pid) : []).map((x) => ({ t: x.t, k: x })))
      .sort((a, b) => b.t - a.t);
    const waiting = (readJson(K.queue) || []).filter((q) => !c.pid || q.body.pid === c.pid);
    if (!items.length && !waiting.length) return '<p class="muted">' + t('Nothing logged in the last 48 hours.') + '</p>';
    const src = SOURCE();
    return '<ul class="list">' + waiting.map((q) => '<li><span class="t">' + when(q.body.at) + '</span><span>' + esc(q.path === 'app/note' ? '✎ ' + noteLine(q.body) : q.path === 'app/check' ? checkLine(q.body) : what(q.body.kind, q.body.amount)) + '</span><span class="src" style="color:var(--h)">' + t('waiting to send') + '</span></li>').join('') +
      items.slice(0, 40).map((x) => (x.e ? '<li><span class="t">' + when(x.t) + '</span><span>' + esc(short(x.e)) + '</span>' +
        '<span class="src">' + esc((src[x.e.source] || x.e.source || '') + (x.e.by ? ' · ' + x.e.by : '')) + '</span>' + (editable && x.e.edit ? '<button data-edit="' + esc(x.e.id) + '">' + t('Edit') + '</button>' : '') + '</li>'
        : x.k ? '<li><span class="t">' + when(x.t) + '</span><span>' + esc(checkLine(x.k)) + '</span><span class="src">' + esc(x.k.by || '') + '</span>' + (editable && x.k.mine ? '<button data-chkdel="' + esc(x.k.id) + '">' + t('Remove') + '</button>' : '') + '</li>'
        : '<li><span class="t">' + when(x.t) + '</span><span>' + esc('✎ ' + noteLine(x.n)) + '</span><span class="src">' + esc(x.n.by || '') + '</span>' + (editable && x.n.mine ? '<button data-notedel="' + esc(x.n.id) + '">' + t('Remove') + '</button>' : '') + '</li>')).join('') + '</ul>';
  }
  function renderLog() {
    const canLog = S.me && S.me.canLog;
    if (!canLog) {
      main(card('<h2>' + t('Logging') + '</h2><p>' + t('This phone shows the glucose and the history. It can\'t log yet: the owner can allow it in su94r Mini (Share to another phone) or in their own su94r app (More).') + '</p>') +
        card('<h2>' + t('Last 48 hours') + '</h2>' + recentList(false)));
      return;
    }
    const L = S.log, carbs = L.kind === 'carbs';
    const kindBtn = (k, label) => '<button data-kind="' + k + '" aria-pressed="' + (L.kind === k) + '">' + label + '</button>';
    const quick = carbs ? [10, 15, 20, 30, 45, 60, 75, 90] : [1, 2, 3, 4, 5, 6, 8, 10];
    const whens = [[0, t('Now')], [15, t('15 min ago')], [30, t('30 min ago')], [60, t('1 h ago')], [120, t('2 h ago')]];
    let m = '';
    if (carbs) {
      m = '<div class="photo"><label class="btn ghost" style="display:block">' + t('📷 Estimate from a photo') + '<input type="file" accept="image/*" capture="environment" id="photo"></label></div>';
      if (L.meal && L.meal.busy) m += '<div class="meal">' + t('Looking at the photo…') + '</div>';
      else if (L.meal && L.meal.error) m += '<div class="meal">' + esc(L.meal.error) + '</div>';
      else if (L.meal && L.meal.food) m += '<div class="meal">' + t('About <b>{g} g</b> of carbs (likely {lo}–{hi} g, {conf} confidence)', { g: L.meal.total, lo: L.meal.low, hi: L.meal.high, conf: esc(S.lang === 'es' ? ({ low: 'baja', medium: 'media', high: 'alta' })[L.meal.confidence] || L.meal.confidence : L.meal.confidence) }) +
        (L.meal.items.length ? ': ' + L.meal.items.map((x) => esc(x.name) + (x.carbs != null ? ' ' + esc(t('about {g} g', { g: x.carbs })) : '')).join(', ') : '') + '.<br><span class="muted small">' + t('Photo estimates are rough: check the number before logging.') + '</span></div>';
    }
    const mic = (window.SpeechRecognition || window.webkitSpeechRecognition) ? '<button class="btn ghost" id="micBtn" style="display:block;width:100%;margin-bottom:12px">' + esc(t('🎤 Say it: "4 units rapid" or "40 grams"')) + '</button>' + (S.heard ? '<p class="note" style="margin-top:-6px">' + esc(S.heard) + '</p>' : '') : '';
    const kinds2 = '<div class="kinds kinds2">' + kindBtn('meter', t('Meter')) + kindBtn('ketone', t('Ketones')) + kindBtn('med', t('Pill')) + kindBtn('weight', t('Weight')) + kindBtn('exercise', t('Exercise')) + '</div>';
    if (['meter', 'ketone', 'med', 'weight', 'exercise'].indexOf(L.kind) >= 0) {
      main(card('<h2>' + t('Log') + '</h2><div class="kinds">' + kindBtn('rapid', t('Rapid insulin')) + kindBtn('basal', t('Long-acting')) + kindBtn('carbs', t('Carbs')) + kindBtn('note', t('Note')) + '</div>' + kinds2 + checkForm(whens)) + card('<h2>' + t('Last 48 hours') + '</h2>' + recentList(true)));
      return;
    }
    if (L.kind === 'note') {
      const N = S.note;
      main(card('<h2>' + t('Log') + '</h2><div class="kinds">' + kindBtn('rapid', t('Rapid insulin')) + kindBtn('basal', t('Long-acting')) + kindBtn('carbs', t('Carbs')) + kindBtn('note', t('Note')) + '</div>' + kinds2 +
        '<div class="muted small" style="margin-top:12px">' + t('Tags') + '</div><div class="when">' + TAGS().map((x) => '<button data-tag="' + x[0] + '" aria-pressed="' + (N.tags.indexOf(x[0]) >= 0) + '">' + esc(x[1]) + '</button>').join('') + '</div>' +
        '<textarea id="noteText" class="note-text" rows="2" maxlength="280" placeholder="' + esc(t('What happened? (optional with a tag)')) + '">' + esc(N.text) + '</textarea>' +
        '<div class="muted small">' + t('When') + '</div><div class="when">' + whens.map((w) => '<button data-ago="' + w[0] + '" aria-pressed="' + (L.ago === w[0]) + '">' + w[1] + '</button>').join('') + '</div>' +
        '<button class="btn wide" id="noteBtn"' + (N.tags.length || N.text.trim() ? '' : ' disabled') + '>' + t('Save note') + '</button>' +
        '<p class="note">' + t('Notes show on the graph, in the report and in the patterns: su94r looks at what follows each tag.') + '</p>') +
        card('<h2>' + t('Last 48 hours') + '</h2>' + recentList(true)));
      return;
    }
    if (carbs) {
      const favs = S.meals && S.meals.pid === cur().pid ? S.meals.list : null;
      if (!favs) loadMeals();
      m += '<button class="btn ghost" id="scanBtn" style="display:block;width:100%;margin-top:8px">' + t('📦 Scan a barcode') + '</button>';
      m += '<div id="favBox">' + favHtml(favs, L) + '</div>';
    }
    const html = card('<h2>' + t('Log') + '</h2>' + mic + '<div class="kinds">' + kindBtn('rapid', t('Rapid insulin')) + kindBtn('basal', t('Long-acting')) + kindBtn('carbs', t('Carbs')) + kindBtn('note', t('Note')) + '</div>' + kinds2 + m +
      '<div class="row" style="margin-top:10px"><label class="muted small" for="otherKind">' + t('Other insulin') + '</label><select id="otherKind"><option value="">—</option>' +
      [['short', t('Regular')], ['intermediate', 'NPH'], ['mix', t('Pre-mixed')]].map((o) => '<option value="' + o[0] + '"' + (L.kind === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>' +
      '<div class="amount"><button data-step="-1" aria-label="' + t('Less') + '">−</button><output id="amt" aria-live="polite">' + (L.amount || 0) + '<small>' + (carbs ? t('grams') : t('units')) + '</small></output><button data-step="1" aria-label="' + t('More') + '">+</button></div>' +
      '<div class="quick">' + quick.map((q) => '<button data-amount="' + q + '">' + q + (carbs ? ' g' : ' u') + '</button>').join('') + '</div>' +
      '<div class="muted small">' + t('When') + '</div><div class="when">' + whens.map((w) => '<button data-ago="' + w[0] + '" aria-pressed="' + (L.ago === w[0]) + '">' + w[1] + '</button>').join('') + '</div>' +
      '<button class="btn wide" id="logBtn"' + (L.amount > 0 ? '' : ' disabled') + '>' + esc(L.amount > 0 ? t('Log {what}', { what: what(L.kind, L.amount) }) : t('Choose an amount')) + '</button>' +
      '<p class="note">' + t('Logged doses reach su94r Mini, Alexa and the double-dose check. su94r never suggests a dose.') + '</p>');
    main(html + card('<h2>' + t('Last 48 hours') + '</h2>' + recentList(true)));
  }
  function setAmount(v) {
    const carbs = S.log.kind === 'carbs';
    const max = carbs ? 300 : 100;
    S.log.amount = Math.max(0, Math.min(max, carbs ? Math.round(v) : Math.round(v * 2) / 2));
    renderLog();
  }

  // A sheet that asks before anything is saved.
  function sheet(inner, buttons) {
    closeSheet();
    const old = $('toast'); if (old) old.remove();
    const bg = document.createElement('div');
    bg.className = 'sheet-bg'; bg.id = 'sheet';
    bg.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' + inner + '<div class="row">' + buttons.map((b, k) => '<button class="' + b[1] + '" data-b="' + k + '">' + esc(b[0]) + '</button>').join('') + '</div></div>';
    bg.addEventListener('click', (e) => {
      if (e.target === bg) return closeSheet();
      const k = e.target.getAttribute && e.target.getAttribute('data-b');
      if (k != null) buttons[Number(k)][2](e.target);
    });
    document.body.appendChild(bg);
    const first = bg.querySelector('button'); if (first) first.focus();
  }
  function closeSheet() { stopScan(); const s = $('sheet'); if (s) s.remove(); }
  let toastTimer = null;
  function toast(text, action, fn) {
    const old = $('toast'); if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'toast'; el.id = 'toast'; el.setAttribute('role', 'status');
    el.innerHTML = '<span>' + esc(text) + '</span>' + (action ? '<button>' + esc(action) + '</button>' : '');
    if (action) el.querySelector('button').onclick = () => { el.remove(); fn(); };
    document.body.appendChild(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.remove(), action ? 10000 : 4000);
  }
  // Log by voice: the phone's own speech recognition turns it into text; the server reads the
  // text the same way as a Telegram message (tglog.js, English or Spanish); nothing is saved
  // before "Log it".
  function listen(btn) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.lang = S.lang === 'es' ? 'es-US' : 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 3;
    btn.disabled = true; btn.textContent = t('🎤 Listening…');
    rec.onerror = (e) => { S.heard = e.error === 'not-allowed' ? t('The microphone is blocked for su94r. Allow it in the browser settings.') : t('Did not catch that. Try again.'); renderLog(); };
    rec.onend = () => { if (btn.isConnected) { btn.disabled = false; btn.textContent = t('🎤 Say it: "4 units rapid" or "40 grams"'); } };
    rec.onresult = async (e) => {
      const alts = Array.from(e.results[0] || []).map((a) => a.transcript);
      let r = null;
      for (const text of alts) {
        try { r = await api('app/parse', { method: 'POST', body: { text } }); } catch (x) { r = { ok: false, error: x.message }; }
        if (r.ok) break;
      }
      if (!r || !r.ok) { S.heard = t('Heard "{t}".', { t: alts[0] || '' }) + ' ' + ((r && r.error) || ''); renderLog(); return; }
      S.heard = t('Heard "{t}".', { t: r.heard });
      S.log.kind = r.kind; S.log.amount = r.amount; S.log.ago = r.minutesAgo || 0; S.log.meal = null;
      renderLog();
      askToLog();
    };
    try { rec.start(); } catch (x) { btn.disabled = false; }
  }

  function askToLog() {
    const L = S.log, c = cur();
    const when = L.ago ? t('{m} min ago', { m: L.ago }) : t('now');
    L.cid = Date.now().toString(36); L.at = Date.now() - L.ago * MIN;
    sheet('<h3>' + esc(t('Log {what}, {when}?', { what: what(L.kind, L.amount), when })) + '</h3>' + (c.info && c.info.name ? '<p class="muted">' + esc(t('For {name}.', { name: c.info.name })) + '</p>' : '') +
      (L.kind === 'carbs' ? '<label for="mealName">' + t('Name it to keep it as a favorite (optional)') + '</label><input id="mealName" maxlength="40" autocomplete="off" value="' + esc(L.mealName || '') + '">' : ''),
      [[t('Log it'), 'btn', () => send(false)], [t('Cancel'), 'btn ghost', closeSheet]]);
  }
  async function send(confirm) {
    const L = S.log, c = cur();
    document.querySelectorAll('#sheet button').forEach((b) => { b.disabled = true; });
    if ($('mealName')) L.mealName = $('mealName').value.trim();
    const body = { kind: L.kind, amount: L.amount, at: L.at || Date.now() - L.ago * MIN, pid: c.pid, confirm, cid: L.cid || Date.now().toString(36), meal: L.kind === 'carbs' ? L.mealName || '' : '' };
    let r;
    try { r = await api('app/log', { method: 'POST', body }); }
    catch (e) {
      if (e instanceof TypeError) { enqueue('app/log', body); closeSheet(); S.log.amount = 0; S.log.meal = null; S.log.mealName = ''; toast(t('No signal: saved on this phone; it sends by itself when back online.')); if (S.tab === 'log') renderLog(); return; }
      sheet('<h3>' + t('Not logged') + '</h3><p>' + esc(e.message) + '</p>', [[t('Close'), 'btn ghost', closeSheet]]); return;
    }
    if (r.confirm) {
      sheet('<h3>' + esc(t('Log {what} anyway?', { what: what(L.kind, L.amount) })) + '</h3><div class="warnbox">' + esc(r.warning) + '</div><p class="muted small">' + t('Check before logging a second dose.') + '</p>',
        [[t('Log anyway'), 'btn warn', () => send(true)], [t('Cancel'), 'btn ghost', closeSheet]]);
      return;
    }
    closeSheet();
    S.log.amount = 0; S.log.meal = null; S.log.mealName = ''; S.log.cid = null; S.log.at = null; S.meals = null;
    toast(r.text, t('Undo'), () => undo(r.id));
    await refreshRecent();
    if (S.tab === 'log') renderLog();
  }
  async function undo(id) {
    try { await api('app/undo', { method: 'POST', body: { id } }); toast(t('Removed.')); }
    catch (e) { toast(e.message); }
    await refreshRecent();
    if (S.tab === 'log') renderLog();
  }
  // ---------- meter, ketones, pills, weight, exercise (checks.js) ----------
  const ACTS = ['walk', 'run', 'bike', 'swim', 'gym', 'sport', 'yoga', 'other'];
  function checkLine(k) {
    const units = (cur().info && cur().info.units) || 'mg/dL';
    if (k.kind === 'meter') return '🩸 ' + (k.value != null ? fmt(k.value, units) + ' ' + units : '') + ' (' + t('meter') + ')';
    if (k.kind === 'ketone') return '🧪 ' + t('Ketones') + ': ' + (k.unit === 'urine' ? t(k.label) + ' (' + t('urine') + ')' : k.value + ' mmol/L');
    if (k.kind === 'weight') { const lb = store.get(K.wunit) === 'lb'; return '⚖️ ' + (lb ? Math.round(Number(k.value) / 0.45359237 * 10) / 10 + ' lb' : k.value + ' kg'); }
    if (k.kind === 'exercise') return '🏃 ' + k.value + ' min · ' + t(k.label || 'other');
    return '💊 ' + (k.label || '') + (k.value ? ' · ' + k.value + (k.unit ? ' ' + k.unit : '') : '');
  }
  function checkForm(whens) {
    const L = S.log, C = S.chk, units = (cur().info && cur().info.units) || 'mg/dL';
    const chip = (attr, v, label, on) => '<button ' + attr + '="' + esc(v) + '" aria-pressed="' + Boolean(on) + '">' + esc(label) + '</button>';
    let h = '';
    if (L.kind === 'meter') h = '<label class="muted small" for="chkValue">' + esc(t('Meter reading ({u})', { u: units })) + '</label><input id="chkValue" class="big-input" type="number" inputmode="decimal" step="' + (units === 'mmol/L' ? '0.1' : '1') + '" value="' + esc(C.value) + '">';
    else if (L.kind === 'ketone') {
      h = '<div class="when">' + chip('data-ktype', 'blood', t('Blood (mmol/L)'), C.ketone === 'blood') + chip('data-ktype', 'urine', t('Urine'), C.ketone === 'urine') + '</div>';
      h += C.ketone === 'blood' ? '<input id="chkValue" class="big-input" type="number" inputmode="decimal" step="0.1" placeholder="0.4" value="' + esc(C.value) + '">'
        : '<div class="when">' + ['negative', 'trace', 'small', 'moderate', 'large'].map((x) => chip('data-klabel', x, t(x), C.label === x)).join('') + '</div>';
    } else if (L.kind === 'med') {
      const meds = S.medsList;
      if (!meds) loadMeds();
      h = meds && meds.length ? '<div class="muted small">' + t('Your medicines') + '</div><div class="when">' + meds.map((m) => chip('data-mlabel', m.name, m.name, C.label === m.name)).join('') + '</div>'
        : '<p class="muted small">' + t('Add your medicines in su94r Mini (Settings → Medicines) to pick them here, or type one:') + '</p><input id="chkLabel" class="big-input" maxlength="60" placeholder="' + esc(t('Medicine name')) + '" value="' + esc(C.label) + '">';
    } else if (L.kind === 'weight') {
      const lb = store.get(K.wunit) !== 'kg';
      h = '<div class="when">' + chip('data-wunit', 'lb', 'lb', lb) + chip('data-wunit', 'kg', 'kg', !lb) + '</div><input id="chkValue" class="big-input" type="number" inputmode="decimal" step="0.1" value="' + esc(C.value) + '">';
    } else if (L.kind === 'exercise') {
      h = '<div class="when">' + ACTS.map((a) => chip('data-act', a, t(a), C.act === a)).join('') + '</div><div class="muted small">' + t('Minutes') + '</div><div class="quick" style="justify-content:flex-start">' + [15, 30, 45, 60, 90].map((m) => '<button data-mins="' + m + '"' + (String(C.value) === String(m) ? ' style="background:var(--fg);color:var(--bg);border-color:var(--fg)"' : '') + '>' + m + '</button>').join('') + '</div><input id="chkValue" class="big-input" type="number" inputmode="numeric" value="' + esc(C.value) + '">';
    }
    h += '<div class="muted small">' + t('When') + '</div><div class="when">' + whens.map((w) => '<button data-ago="' + w[0] + '" aria-pressed="' + (L.ago === w[0]) + '">' + w[1] + '</button>').join('') + '</div>';
    return h + '<button class="btn wide" id="chkBtn">' + t('Save') + '</button>';
  }
  async function loadMeds() {
    if (S.medsLoading) return;
    S.medsLoading = true;
    try { S.medsList = (await api('app/meds')).meds || []; } catch (e) { S.medsList = []; }
    S.medsLoading = false;
    if (S.tab === 'log' && S.log.kind === 'med' && !$('sheet')) renderLog();
  }
  async function saveCheck() {
    const L = S.log, C = S.chk, units = (cur().info && cur().info.units) || 'mg/dL';
    const v = $('chkValue') ? $('chkValue').value : C.value;
    const body = { pid: cur().pid, kind: L.kind, at: Date.now() - L.ago * MIN, cid: Date.now().toString(36) };
    if (L.kind === 'meter') Object.assign(body, { value: v, unit: units });
    else if (L.kind === 'ketone') Object.assign(body, C.ketone === 'urine' ? { label: C.label } : { value: v });
    else if (L.kind === 'med') Object.assign(body, { label: $('chkLabel') ? $('chkLabel').value : C.label });
    else if (L.kind === 'weight') Object.assign(body, { value: v, unit: store.get(K.wunit) === 'kg' ? 'kg' : 'lb' });
    else if (L.kind === 'exercise') Object.assign(body, { value: v, label: C.act });
    let r;
    try { r = await api('app/check', { method: 'POST', body }); }
    catch (e) {
      if (!(e instanceof TypeError)) { toast(e.message); return; }
      enqueue('app/check', body); toast(t('Logged on this phone; it sends by itself when back online.'));
      S.chk = { ketone: C.ketone, label: '', value: '', act: C.act }; renderLog(); return;
    }
    S.chk = { ketone: C.ketone, label: '', value: '', act: C.act };
    // A sensor far off the meter, or ketones above normal: a sheet, so it is read.
    if ((r.sensor && r.sensor.off) || (r.level && r.level !== 'normal')) sheet('<h3>' + t(L.kind === 'meter' ? 'Meter check' : 'Ketone result') + '</h3><p>' + esc(r.text) + '</p>', [[t('Close'), 'btn', closeSheet]]);
    else toast(r.text);
    await refreshRecent();
    if (S.tab === 'log') renderLog();
  }
  async function removeCheck(id) {
    try { await api('app/checks/remove', { method: 'POST', body: { id } }); toast(t('Removed.')); } catch (e) { toast(e.message); }
    await refreshRecent(); if (S.tab === 'log') renderLog();
  }
  async function exportCsvFile(btn) {
    btn.disabled = true; btn.textContent = t('Preparing…');
    try {
      const res = await fetch('/app/export?days=90&pid=' + encodeURIComponent(cur().pid), { headers: { Authorization: 'Bearer ' + store.get(K.token), 'X-Su94r-Lang': S.lang }, cache: 'no-store' });
      if (!res.ok) throw new Error(t('The server answered {s}.', { s: res.status }));
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url; a.download = 'su94r-' + new Date().toISOString().slice(0, 10) + '.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (e) { toast(e.message); }
    btn.disabled = false; btn.textContent = t('Download the spreadsheet');
  }

  // ---------- offline queue: logs and notes made without signal go out when it is back ----------
  function enqueue(path, body) {
    const q = readJson(K.queue) || [];
    if (!q.some((x) => x.body.cid === body.cid && x.path === path)) q.push({ path, body });
    store.set(K.queue, JSON.stringify(q.slice(-50)));
  }
  function dropQueued(path, cid) { store.set(K.queue, JSON.stringify((readJson(K.queue) || []).filter((x) => !(x.path === path && x.body.cid === cid)))); }
  let flushing = false;
  async function flushQueue() {
    const q = readJson(K.queue) || [];
    if (flushing || !q.length || !store.get(K.token)) return;
    flushing = true;
    let asked = null;
    try {
      for (const item of q) {
        let r;
        try { r = await api(item.path, { method: 'POST', body: item.body }); }
        catch (e) { if (e instanceof TypeError) break; dropQueued(item.path, item.body.cid); toast(t('Could not send a saved entry: {e}', { e: e.message })); continue; }
        dropQueued(item.path, item.body.cid);
        if (r.confirm) { asked = { item, warning: r.warning }; break; }
      }
    } finally { flushing = false; }
    await refreshRecent();
    if (S.tab === 'log') renderLog();
    if (asked) {
      const b = asked.item.body;
      sheet('<h3>' + esc(t('Saved while offline: {what}.', { what: what(b.kind, b.amount) })) + '</h3><div class="warnbox">' + esc(asked.warning) + '</div>',
        [[t('Log anyway'), 'btn warn', async () => {
          closeSheet();
          try { const r = await api('app/log', { method: 'POST', body: Object.assign({}, b, { confirm: true }) }); toast(r.text); }
          catch (e) { if (e instanceof TypeError) enqueue('app/log', Object.assign({}, b, { confirm: true })); else toast(e.message); }
          await refreshRecent(); if (S.tab === 'log') renderLog();
        }], [t('Do not log'), 'btn ghost', closeSheet]]);
    }
  }

  // ---------- notes ----------
  async function saveNote() {
    const L = S.log, c = cur();
    const text = ($('noteText') || { value: S.note.text }).value;
    const body = { pid: c.pid, text, tags: S.note.tags.slice(), at: Date.now() - L.ago * MIN, cid: Date.now().toString(36) };
    try { const r = await api('app/note', { method: 'POST', body }); toast(r.text); }
    catch (e) {
      if (!(e instanceof TypeError)) { toast(e.message); return; }
      enqueue('app/note', body); toast(t('No signal: saved on this phone; it sends by itself when back online.'));
    }
    S.note = { tags: [], text: '' };
    await refreshRecent();
    if (S.tab === 'log') renderLog();
  }
  async function removeNote(id) {
    try { await api('app/notes/remove', { method: 'POST', body: { id } }); toast(t('Removed.')); } catch (e) { toast(e.message); }
    await refreshRecent(); if (S.tab === 'log') renderLog();
  }

  // ---------- changing a logged entry ----------
  function editEntry(id) {
    const e = S.recent && S.recent.events.find((x) => x.id === id); if (!e) return;
    const carbs = e.type === 'meal';
    const ago0 = Math.round((Date.now() - e.t) / MIN);
    sheet('<h3>' + t('Change this entry') + '</h3><p class="muted small">' + esc(clock(e.t) + ' · ' + short(e)) + '</p>' +
      '<label for="edAmt">' + t(carbs ? 'Carbs (grams)' : 'Insulin (units)') + '</label><input id="edAmt" type="number" inputmode="decimal" step="' + (carbs ? 1 : 0.5) + '" min="0" value="' + (e.amount || '') + '">' +
      (carbs ? '' : '<label for="edKind">' + t('Kind') + '</label><select id="edKind">' + ['rapid', 'basal', 'short', 'intermediate', 'mix'].map((k) => '<option value="' + k + '"' + (e.kind === k ? ' selected' : '') + '>' + esc(KIND()[k]) + '</option>').join('') + '</select>') +
      '<label for="edAgo">' + t('Minutes ago') + '</label><input id="edAgo" type="number" inputmode="numeric" min="0" max="1440" value="' + ago0 + '">',
      [[t('Save'), 'btn', async () => {
        const body = { id, amount: Number($('edAmt').value) };
        if ($('edKind')) body.kind = $('edKind').value;
        if (Number($('edAgo').value) !== ago0) body.minutesAgo = Number($('edAgo').value);
        try { const r = await api('app/edit', { method: 'POST', body }); closeSheet(); toast(r.text); } catch (x) { toast(x.message); return; }
        await refreshRecent(); if (S.tab === 'log') renderLog();
      }], [t('Remove'), 'btn ghost', async () => {
        try { await api('app/remove', { method: 'POST', body: { id } }); closeSheet(); toast(t('Removed.')); } catch (x) { toast(x.message); return; }
        await refreshRecent(); if (S.tab === 'log') renderLog();
      }], [t('Cancel'), 'btn ghost', closeSheet]]);
  }

  // ---------- favorite meals ----------
  // Drawn into their own box: when they arrive, only that box changes, so a photo being picked
  // (the file input) is never replaced mid-way.
  function favHtml(favs, L) {
    if (!favs || !favs.length) return '';
    let h = '<div class="muted small" style="margin-top:10px">' + t('Favorites') + '</div><div class="quick" style="justify-content:flex-start">' + favs.map((f, k) => '<button data-fav="' + k + '"' + (L.mealName === f.name ? ' style="background:var(--fg);color:var(--bg);border-color:var(--fg)"' : '') + '>' + esc(f.name) + ' · ' + f.carbs + ' g</button>').join('') + '</div>';
    const chosen = favs.find((f) => f.name === L.mealName);
    if (chosen) h += '<p class="small">' + esc(t('★ {name}', { name: chosen.name })) + ' <button class="btn ghost" style="padding:4px 10px" data-favdel="' + esc(chosen.id) + '">' + t('Remove from favorites') + '</button></p>';
    return h;
  }
  async function loadMeals() {
    const pid = cur().pid;
    if (S.mealsLoading === pid) return;
    S.mealsLoading = pid;
    try { S.meals = { pid, list: (await api('app/meals?pid=' + encodeURIComponent(pid))).meals || [] }; } catch (e) { S.meals = { pid, list: [] }; }
    S.mealsLoading = null;
    const box = $('favBox');
    if (box && S.log.kind === 'carbs' && S.meals.pid === cur().pid) box.innerHTML = favHtml(S.meals.list, S.log);
  }

  // ---------- barcode: the camera where the browser can read barcodes, typing everywhere ----------
  function stopScan() {
    const sc = S.scan; if (!sc) return;
    S.scan = null;
    clearInterval(sc.timer);
    if (sc.stream) sc.stream.getTracks().forEach((tr) => tr.stop());
  }
  async function scan() {
    const can = 'BarcodeDetector' in window && navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
    sheet('<h3>' + t('Scan a barcode') + '</h3>' + (can ? '<video id="scanVideo" playsinline muted style="width:100%;max-height:45vh;border-radius:12px;background:#000"></video><p class="note">' + t('Point the camera at the barcode.') + '</p>' : '<p class="muted small">' + t('This phone cannot scan in the browser. Type the numbers under the barcode.') + '</p>') +
      '<label for="scanCode">' + t('Barcode number') + '</label><input id="scanCode" inputmode="numeric" maxlength="16" autocomplete="off">',
      [[t('Look it up'), 'btn', () => lookup($('scanCode').value)], [t('Cancel'), 'btn ghost', closeSheet]]);
    if (!can) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      const video = $('scanVideo');
      if (!video) { stream.getTracks().forEach((tr) => tr.stop()); return; }
      video.srcObject = stream; await video.play().catch(() => {});
      const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
      S.scan = { stream, timer: setInterval(async () => {
        if (!S.scan || video.readyState < 2) return;
        try { const found = await det.detect(video); if (found.length && S.scan) lookup(found[0].rawValue); } catch (e) { /* keep looking */ }
      }, 350) };
    } catch (e) { /* no camera: typing still works */ }
  }
  async function lookup(code) {
    stopScan();
    const c = String(code || '').replace(/\D/g, '');
    if (c.length < 8 || c.length > 14) { toast(t('A barcode is 8 to 14 digits.')); return; }
    sheet('<h3>' + t('Looking it up…') + '</h3>', [[t('Cancel'), 'btn ghost', closeSheet]]);
    let r;
    try { r = await api('app/food?barcode=' + c); } catch (e) { sheet('<h3>' + t('Not found') + '</h3><p>' + esc(e.message) + '</p>', [[t('Close'), 'btn ghost', closeSheet]]); return; }
    if (!r.found || (r.per100 == null && r.perServing == null)) {
      sheet('<h3>' + t(r.found ? 'No carbs listed' : 'Not found') + '</h3><p>' + esc(r.found ? t('{name} has no carbs listed in Open Food Facts. Type the carbs from the label.', { name: r.name }) : t('That barcode is not in Open Food Facts yet. Type the carbs from the label.')) + '</p>', [[t('Close'), 'btn ghost', closeSheet]]);
      return;
    }
    S.food = r;
    foodSheet(1, 100);
  }
  function foodSheet(servings, grams) {
    const r = S.food;
    const byServing = r.perServing != null;
    const carbs = Math.round(byServing ? r.perServing * servings : (r.per100 * grams) / 100);
    sheet('<h3>' + esc(r.name) + '</h3>' +
      (byServing ? '<p>' + esc(t('{g} g of carbs per serving ({size})', { g: r.perServing, size: r.servingSize || '—' })) + '</p><div class="muted small">' + t('Servings') + '</div><div class="quick" style="justify-content:flex-start">' + [0.5, 1, 1.5, 2, 3].map((x) => '<button data-serv="' + x + '"' + (x === servings ? ' style="background:var(--fg);color:var(--bg);border-color:var(--fg)"' : '') + '>' + x + '</button>').join('') + '</div>'
        : '<p>' + esc(t('{g} g of carbs per 100 g', { g: r.per100 })) + '</p><label for="foodGrams">' + t('How many grams did you eat?') + '</label><input id="foodGrams" type="number" inputmode="numeric" min="1" max="2000" value="' + grams + '">') +
      '<p class="note">' + t('From Open Food Facts. Check the label.') + '</p>',
      [[t('Use {g} g', { g: carbs }), 'btn', () => {
        const g = byServing ? carbs : Math.round((r.per100 * Number(($('foodGrams') || {}).value || grams)) / 100);
        closeSheet();
        S.log.kind = 'carbs'; S.log.amount = Math.max(0, Math.min(300, g)); S.log.mealName = r.name.slice(0, 40); S.log.meal = null;
        renderLog();
      }], [t('Cancel'), 'btn ghost', closeSheet]]);
    const sh = $('sheet');
    if (sh) {
      sh.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-serv]'); if (b) foodSheet(Number(b.dataset.serv), grams); });
      const gi = $('foodGrams');
      if (gi) gi.addEventListener('change', () => foodSheet(servings, Number(gi.value) || grams));
    }
  }

  function shrink(file, max) {
    return new Promise((ok, no) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const cv = document.createElement('canvas');
        cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        ok(cv.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => { URL.revokeObjectURL(url); no(new Error(t('This phone could not open that photo.'))); };
      img.src = url;
    });
  }
  async function photo(file) {
    S.log.meal = { busy: true }; renderLog();
    try {
      const image = await shrink(file, 1024);
      const res = await fetch('/app/meal', { method: 'POST', cache: 'no-store', headers: { Authorization: 'Bearer ' + store.get(K.token), 'Content-Type': 'application/json', 'X-Su94r-Lang': S.lang }, body: JSON.stringify({ image }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || t('The photo check answered {s}.', { s: res.status }));
      const m = j.meal;
      if (!m) throw new Error(t('Could not read that photo. Type the grams instead.'));
      if (!m.food) throw new Error(t('No food seen in that photo. Type the grams instead.'));
      S.log.meal = m; S.log.amount = m.total;
    } catch (e) { S.log.meal = { error: e.message }; }
    if (S.tab === 'log') renderLog();
  }

  // ---------- low alerts in this app (web push) ----------
  async function swReady() {
    return Promise.race([navigator.serviceWorker.ready, new Promise((ok, no) => setTimeout(() => no(new Error(t('The app is still installing its helper. Try again in a moment.'))), 8000))]);
  }
  async function pushState() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    try { const reg = await swReady(); return (await reg.pushManager.getSubscription()) && Notification.permission === 'granted' ? 'on' : 'off'; } catch (e) { return 'off'; }
  }
  async function pushOn() {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error(t('Notifications were not allowed. Allow them for su94r in the phone\'s settings, then try again.'));
    const { key } = await api('app/push/key');
    const reg = await swReady();
    let sub = await reg.pushManager.getSubscription();
    const opts = { userVisibleOnly: true, applicationServerKey: fromB64u(key) };
    try { if (!sub) sub = await reg.pushManager.subscribe(opts); }
    catch (e) { if (sub) await sub.unsubscribe(); sub = await reg.pushManager.subscribe(opts); }
    const j = sub.toJSON();
    await api('app/push/subscribe', { method: 'POST', body: { endpoint: j.endpoint, keys: j.keys, lang: S.lang } });
  }
  async function pushOff() {
    const reg = await swReady();
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    await api('app/push/unsubscribe', { method: 'POST', body: { endpoint: sub.endpoint } }).catch(() => {});
    await sub.unsubscribe();
  }

  // ---------- supplies ----------
  const SUPPLY = () => [['rapid', t('Rapid insulin')], ['basal', t('Long-acting insulin')], ['short', t('Regular insulin')], ['intermediate', t('NPH insulin')], ['mix', t('Pre-mixed insulin')], ['sensors', t('Sensors')]];
  const supplyLabel = (item) => (SUPPLY().find((o) => o[0] === item) || [item, item])[1];
  function editSupply(item) {
    const s = (S.supplies || []).find((x) => x.item === item) || null;
    const free = SUPPLY().filter((o) => !(S.supplies || []).some((x) => x.item === o[0]));
    sheet('<h3>' + esc(s ? supplyLabel(s.item) : t('Add supplies')) + '</h3>' +
      (s ? '' : '<label for="supItem">' + t('What') + '</label><select id="supItem">' + free.map((o) => '<option value="' + o[0] + '">' + o[1] + '</option>').join('') + '</select>') +
      '<label for="supHave">' + t('On hand now (units of insulin, or sensors)') + '</label><input id="supHave" type="number" inputmode="decimal" min="0" value="' + (s ? s.left : '') + '">' +
      '<p class="note" style="margin-top:-4px">' + t('A U-100 pen holds 300 units; a 10 mL vial 1000.') + '</p>' +
      '<label for="supWarn">' + t('Remind me when it is down to') + '</label><input id="supWarn" type="number" inputmode="decimal" min="0" placeholder="' + esc(t('for example 300 units, or 1 sensor')) + '" value="' + (s && s.warnAt ? s.warnAt : '') + '">' +
      '<label for="supRefill">' + t('Refill date (optional)') + '</label><input id="supRefill" type="date" value="' + (s && s.refillOn ? esc(s.refillOn) : '') + '">',
      [[t('Save'), 'btn', () => saveSupply(s ? s.item : null)]].concat(s ? [[t('Remove'), 'btn ghost', () => removeSupply(s.item)]] : []).concat([[t('Cancel'), 'btn ghost', closeSheet]]));
  }
  async function saveSupply(item) {
    const body = { pid: cur().pid, item: item || $('supItem').value, onHand: $('supHave').value, warnAt: $('supWarn').value, refillOn: $('supRefill').value || null };
    try { await api('app/supplies/save', { method: 'POST', body }); closeSheet(); toast(t('Saved.')); }
    catch (e) { toast(e.message); return; }
    if (S.tab === 'more') renderMore();
  }
  async function removeSupply(item) {
    try { await api('app/supplies/remove', { method: 'POST', body: { pid: cur().pid, item } }); closeSheet(); toast(t('Removed.')); }
    catch (e) { toast(e.message); return; }
    if (S.tab === 'more') renderMore();
  }

  // ---------- treating a low ----------
  function askToTreat(grams) {
    const plan = (S.recent && S.recent.plan) || { minutes: 15 };
    sheet('<h3>' + esc(t('Log {g} g to treat the low?', { g: grams })) + '</h3><p class="muted">' + esc(t('The reminders stop, and su94r rechecks in {n} minutes.', { n: plan.minutes })) + '</p>',
      [[t('Log it'), 'btn', async () => {
        document.querySelectorAll('#sheet button').forEach((b) => { b.disabled = true; });
        try {
          const r = await api('app/treat', { method: 'POST', body: { grams, pid: cur().pid } });
          closeSheet(); S.treatGrams = null; S.pendingAck = null;
          toast(r.text, t('Undo'), () => undo(r.id));
        } catch (e) { sheet('<h3>' + t('Not logged') + '</h3><p>' + esc(e.message) + '</p>', [[t('Close'), 'btn ghost', closeSheet]]); return; }
        await refreshRecent();
      }], [t('Cancel'), 'btn ghost', closeSheet]]);
  }
  async function sendAck() {
    const a = S.pendingAck; if (!a) return;
    try {
      const r = await fetch(a, { method: 'POST', cache: 'no-store' });
      toast(r.ok ? t('Got it. Reminders for this low stop.') : t('That alert was already answered.'));
    } catch (e) { toast(t('Could not reach the server. Try again.')); return; }
    S.pendingAck = null;
    renderNow();
  }

  // ---------- do alerts reach anyone? (coverage.js) ----------
  async function loadCover() {
    if (!(S.me && S.me.role === 'me')) return null;
    try { S.cover = await api('app/coverage'); } catch (e) { /* keep the last */ }
    return S.cover;
  }
  async function drill() {
    try { const r = await api('app/drill', { method: 'POST', body: {} }); toast(r.text); } catch (e) { toast(e.message); }
    setTimeout(() => loadCover().then(() => { if (S.tab === 'now' && !$('sheet')) renderNow(); if (S.tab === 'more') renderMore(); }), 60e3);
  }
  function coverCard(c) {
    const words = { 'me.ntfy': 'ntfy', 'me.telegram': 'Telegram', 'me.push': t('the su94r app'), 'family.ntfy': 'ntfy (family)', 'family.telegram': 'Telegram (family)', 'family.push': t('a family phone') };
    const reach = [];
    if (c.me.phones) reach.push(t('the app on {n} phone(s)', { n: c.me.phones }));
    if (c.me.telegram) reach.push(t('{n} Telegram chat(s)', { n: c.me.telegram }));
    let h = '<h2>' + t('Alert check') + '</h2><p>' + esc(t('Reaches: {list}.', { list: reach.length ? reach.join(', ') : t('nothing yet') })) + '</p>';
    if (c.drill) {
      const got = Object.keys(c.drill.got || {}).filter((k) => c.drill.got[k] >= c.drill.at);
      h += '<p class="small">' + esc(got.length ? t('Answered the last drill ({when}): {list}.', { when: ago(c.drill.at), list: got.map((k) => words[k] || k).join(', ') }) : t('No answer to the last drill yet ({when}).', { when: ago(c.drill.at) })) + '</p>';
    }
    h += '<p class="small muted">' + esc(c.calls && c.calls.enabled && c.calls.ready ? t('Phone calls for unanswered lows: on, {n} number(s).', { n: c.calls.numbers }) : t('Phone calls for unanswered lows: set up in su94r Mini (Low alerts → Phone calls).')) + '</p>';
    return card(h + '<button class="btn ghost" id="drillBtn">' + t('Run an alert drill') + '</button>');
  }
  async function driveSheet() {
    sheet('<h3>' + t('🚗 Can I drive?') + '</h3><p class="muted">' + t('Checking…') + '</p>', [[t('Close'), 'btn ghost', closeSheet]]);
    let r;
    try { r = await api('app/drive?pid=' + encodeURIComponent(cur().pid)); } catch (e) { sheet('<h3>' + t('🚗 Can I drive?') + '</h3><p>' + esc(e.message) + '</p>', [[t('Close'), 'btn ghost', closeSheet]]); return; }
    const color = { stop: 'var(--l)', snack: 'var(--h)', watch: 'var(--h)', ok: 'var(--in)', unknown: 'var(--muted)' }[r.level];
    sheet('<h3 style="color:' + color + '">' + esc(r.title) + '</h3>' + r.lines.map((x, i) => '<p class="' + (i === r.lines.length - 1 ? 'note' : '') + '">' + esc(x) + '</p>').join(''), [[t('Close'), 'btn ghost', closeSheet]]);
  }

  // ---------- goals, streaks and the months (daily.js) ----------
  async function loadTrend(force) {
    const pid = cur().pid;
    if (!force && S.trend && S.trend.pid === pid && Date.now() - S.trend.at < 30 * MIN) return S.trend;
    try { S.trend = Object.assign(await api('app/trend?pid=' + encodeURIComponent(pid)), { pid, at: Date.now() }); } catch (e) { /* keep the last */ }
    return S.trend;
  }
  function trendCards() {
    const tr = S.trend; if (!tr || tr.pid !== cur().pid) return '';
    const g = tr.goals;
    let h = card('<h2>' + esc(t('Goal: {goal}% in range', { goal: g.goal })) + '</h2>' +
      kv([[String(g.streak), t('days in a row')], [String(g.best), t('best run')], [g.week.met + '/' + g.week.of, t('last 7 days')], [String(g.noLowStreak), t('days with no lows')]]) +
      (g.today ? '<p class="small">' + esc(t(g.today.onTrack ? 'Today so far: {p} in range, on track.' : 'Today so far: {p} in range.', { p: Math.round(g.today.inRange * 100) + '%' })) + '</p>' : '') +
      (tr.days ? '' : '<p class="note">' + t('Streaks count full days kept on the server; the first appears after the next night check.') + '</p>') +
      (tr.canSet ? '<button class="btn ghost" id="goalBtn">' + t('Change goal') + '</button>' : ''));
    if (tr.months.length || tr.a1c.length) h += card('<h2>' + t('Month by month') + '</h2>' + monthsChart(tr) + '<p class="note">' + t('GMI from the average of each month; squares are your lab A1c results.') + '</p>');
    return h;
  }
  function monthsChart(tr) {
    const ms = tr.months.slice(-12);
    const keys = ms.map((m) => m.month);
    tr.a1c.forEach((a) => { const k = a.takenOn.slice(0, 7); if (keys.indexOf(k) < 0) keys.push(k); });
    keys.sort();
    const show = keys.slice(-12);
    if (!show.length) return '';
    const w = 640, h = 230, pl = 52, pr = 18, pt = 26, pb = 34;
    const vals = ms.map((m) => m.gmi).concat(tr.a1c.map((a) => a.value));
    const lo = Math.min(5, Math.floor(Math.min.apply(null, vals))), hi = Math.max(9, Math.ceil(Math.max.apply(null, vals)));
    const pad = 34;                                      // room for the first and last labels and an A1c square
    const X = (i) => pl + pad + (show.length === 1 ? (w - pl - pr - 2 * pad) / 2 : (i / (show.length - 1)) * (w - pl - pr - 2 * pad));
    const Y = (v) => pt + (1 - (v - lo) / (hi - lo)) * (h - pt - pb);
    let s = '<svg class="g" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(t('GMI by month and lab A1c')) + '">';
    for (let v = lo; v <= hi; v++) s += '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" style="stroke:var(--line)"/><text x="2" y="' + (Y(v) + 7).toFixed(1) + '">' + v + '%</text>';
    const step = Math.ceil(show.length / 6);
    show.forEach((k, i) => { if (i % step === 0 || i === show.length - 1) s += '<text x="' + (X(i) - 20).toFixed(1) + '" y="' + (h - 8) + '">' + esc(new Date(k + '-15T12:00:00').toLocaleDateString(LOC(), { month: 'short' })) + '</text>'; });
    const P = ms.filter((m) => show.indexOf(m.month) >= 0).map((m) => [X(show.indexOf(m.month)), Y(m.gmi), m]);
    if (P.length > 1) s += '<polyline points="' + P.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '" fill="none" style="stroke:var(--in)" stroke-width="3"/>';
    P.forEach((p) => { s += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="6" style="fill:var(--in)"/><text x="' + (p[0] - 18).toFixed(1) + '" y="' + (p[1] - 12).toFixed(1) + '">' + p[2].gmi.toFixed(1) + '</text>'; });
    tr.a1c.forEach((a) => {
      const i = show.indexOf(a.takenOn.slice(0, 7)); if (i < 0) return;
      const x = X(i) + 14, y = Y(a.value);
      s += '<rect x="' + (x - 7).toFixed(1) + '" y="' + (y - 7).toFixed(1) + '" width="14" height="14" rx="2" style="fill:var(--accent)"><title>A1c ' + a.value + '% · ' + esc(a.takenOn) + '</title></rect>';
    });
    return s + '</svg><div class="legend"><span><i style="background:var(--in);border-radius:50%"></i>GMI</span><span><i style="background:var(--accent)"></i>' + t('lab A1c') + '</span></div>';
  }
  function askGoal() {
    const now = (S.trend && S.trend.goals && S.trend.goals.goal) || 70;
    sheet('<h3>' + t('Time-in-range goal') + '</h3><p class="muted small">' + t('The usual goal is 70% of the day between your low and high lines. Pick yours with your doctor.') + '</p>' +
      '<label for="goalSel">' + t('Goal') + '</label><select id="goalSel">' + [50, 55, 60, 65, 70, 75, 80, 85, 90, 95].map((v) => '<option value="' + v + '"' + (v === now ? ' selected' : '') + '>' + v + '%</option>').join('') + '</select>',
      [[t('Save'), 'btn', async () => {
        try { await api('app/goal', { method: 'POST', body: { tir: Number($('goalSel').value) } }); closeSheet(); toast(t('Saved.')); } catch (e) { toast(e.message); return; }
        await loadTrend(true); if (S.tab === 'history') renderHistory();
      }], [t('Cancel'), 'btn ghost', closeSheet]]);
  }

  // ---------- calendar: visits and the feed link (calendar.js) ----------
  async function calendarCard(role) {
    const pid = cur().pid;
    let v;
    try { v = await api('app/appointments?pid=' + encodeURIComponent(pid)); } catch (e) { v = { visits: [], canEdit: false }; }
    let link = null;
    if (role === 'me') { try { link = (await api('app/calendar')).link; } catch (e) { link = null; } if (!link) store.del(K.cal); }
    const feed = link ? store.get(K.cal) : null;
    S.calLink = link;
    let h = '<h2>' + t('Calendar') + '</h2><p class="muted small">' + t('Sensor changes, refill and run-out dates, and doctor visits, in Google, Apple or Outlook calendar. It updates by itself.') + '</p>';
    h += v.visits.length ? '<ul class="list">' + v.visits.map((x) => '<li><span class="t">' + esc(new Date(x.at).toLocaleDateString(LOC(), { month: 'short', day: 'numeric' }) + ' ' + clock(x.at)) + '</span><span>' + esc(x.title + (x.place ? ' · ' + x.place : '')) + '</span>' + (v.canEdit ? '<button data-visitdel="' + esc(x.id) + '">' + t('Remove') + '</button>' : '') + '</li>').join('') + '</ul>'
      : '<p class="muted small">' + t('No doctor visits ahead.') + '</p>';
    if (v.canEdit) h += '<button class="btn ghost" id="visitAdd">' + t('Add a doctor visit') + '</button>';
    if (role === 'me') {
      if (feed) {
        const webcal = feed.replace(/^https:/, 'webcal:');
        h += '<p class="small" style="margin-top:12px">' + t('Subscribe once:') + '</p><div class="row"><a class="btn" href="https://calendar.google.com/calendar/r?cid=' + encodeURIComponent(webcal) + '" target="_blank" rel="noopener">' + t('Google Calendar') + '</a><a class="btn ghost" href="' + esc(webcal) + '">' + t('Apple or Outlook') + '</a><button class="btn ghost" data-copy="' + esc(feed) + '">' + t('Copy') + '</button></div>' +
          '<div class="row" style="margin-top:8px"><button class="btn ghost" id="calNew">' + t('New link') + '</button><button class="btn ghost" id="calOff">' + t('Turn off') + '</button></div>';
      } else if (link) h += '<p class="small">' + t('A calendar link exists on another device. Make a new link to subscribe from here; the old one stops working.') + '</p><div class="row"><button class="btn" id="calNew">' + t('New link') + '</button><button class="btn ghost" id="calOff">' + t('Turn off') + '</button></div>';
      else h += '<div class="row" style="margin-top:10px"><button class="btn" id="calNew">' + t('Add to my calendar') + '</button></div>';
    }
    return card(h);
  }
  function addVisit() {
    const d = new Date(Date.now() + 7 * DAY);
    const pad = (n) => String(n).padStart(2, '0');
    sheet('<h3>' + t('Doctor visit') + '</h3>' +
      '<label for="vDate">' + t('Date') + '</label><input id="vDate" type="date" value="' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '">' +
      '<label for="vTime">' + t('Time') + '</label><input id="vTime" type="time" value="10:00">' +
      '<label for="vTitle">' + t('With whom (for example Dr. Lee)') + '</label><input id="vTitle" maxlength="80">' +
      '<label for="vPlace">' + t('Where (optional)') + '</label><input id="vPlace" maxlength="120">',
      [[t('Save'), 'btn', async () => {
        const at = new Date($('vDate').value + 'T' + ($('vTime').value || '10:00'));
        try { await api('app/appointments/save', { method: 'POST', body: { pid: cur().pid, at: isNaN(at) ? '' : at.toISOString(), title: $('vTitle').value, place: $('vPlace').value } }); closeSheet(); toast(t('Saved.')); } catch (e) { toast(e.message); return; }
        if (S.tab === 'more') renderMore();
      }], [t('Cancel'), 'btn ghost', closeSheet]]);
  }
  function calendarNew() {
    const go = async () => {
      try { const r = await api('app/calendar/new', { method: 'POST', body: {} }); store.set(K.cal, location.origin + '/cal/' + r.token + '.ics'); closeSheet(); toast(t('The calendar link is ready.')); } catch (e) { toast(e.message); return; }
      if (S.tab === 'more') renderMore();
    };
    if (!S.calLink) { go(); return; }
    sheet('<h3>' + t('Make a new calendar link?') + '</h3><p>' + t('Calendars subscribed to the old link stop updating. Subscribe again with the new one.') + '</p>', [[t('New link'), 'btn warn', go], [t('Cancel'), 'btn ghost', closeSheet]]);
  }
  async function calendarOff() {
    try { await api('app/calendar/remove', { method: 'POST', body: {} }); store.del(K.cal); toast(t('The calendar link is off.')); } catch (e) { toast(e.message); return; }
    if (S.tab === 'more') renderMore();
  }

  // ---------- exercise and sick-day modes (night.js) ----------
  function askMode(kind) {
    const hours = kind === 'exercise' ? [1, 2, 4] : [12, 24, 48];
    sheet('<h3>' + t(kind === 'exercise' ? 'Exercise mode' : 'Sick day') + '</h3><p class="muted">' + t(kind === 'exercise' ? 'Low soon warns earlier, from 10 mg/dL above your low line and 30 minutes ahead. It ends by itself.' : 'A check-in every 4 hours while awake (every 2 when above 250): ketones, fluids, your sick-day plan. It ends by itself.') + '</p>',
      hours.map((h) => [h + ' h', 'btn', () => setMode(kind, h)]).concat([[t('Cancel'), 'btn ghost', closeSheet]]));
  }
  async function setMode(kind, hours) {
    try { const r = await api('app/mode', { method: 'POST', body: { mode: kind, hours } }); closeSheet(); toast(r.text); }
    catch (e) { toast(e.message); return; }
    await refreshRecent();
  }

  // ---------- bedside screen ----------
  // A dim clock for the nightstand that keeps the screen on, turns red and beeps for a low (or a
  // low alert nobody answered), with "I'm OK" on phones that may log. The phone's silent switch
  // and volume still apply; the alerts (app, ntfy, Telegram) stay the first line.
  const bed = { el: null, timer: null, data: null, lock: null, audio: null, beepAt: 0, quietUntil: 0 };
  async function bedOpen() {
    if (bed.el) return;
    const el = document.createElement('div');
    el.id = 'bed'; el.className = 'bed'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', t('Bedside screen'));
    el.addEventListener('click', bedClick);
    document.body.appendChild(el);
    bed.el = el;
    // Made on the tap that opened it, so the phone lets it make sound later.
    try { bed.audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { bed.audio = null; }
    document.addEventListener('visibilitychange', bedLock);
    bed.timer = setInterval(bedTick, 5000);
    bed.data = setInterval(() => { refreshLive(); refreshRecent(); }, 60e3);
    bedTick();
    await bedLock();
  }
  function bedClose() {
    if (!bed.el) return;
    clearInterval(bed.timer); clearInterval(bed.data);
    document.removeEventListener('visibilitychange', bedLock);
    try { if (bed.lock) bed.lock.release(); } catch (e) { /* already gone */ }
    try { if (bed.audio) bed.audio.close(); } catch (e) { /* already gone */ }
    bed.el.remove(); bed.el = null; bed.lock = null; bed.audio = null;
  }
  async function bedLock() {
    if (!bed.el || document.visibilityState !== 'visible' || !navigator.wakeLock) return;
    try { bed.lock = await navigator.wakeLock.request('screen'); } catch (e) { bed.lock = null; }
  }
  function beep() {
    const a = bed.audio; if (!a) return;
    if (a.state === 'suspended') a.resume().catch(() => {});
    [0, 0.35, 0.7].forEach((d) => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = 'square'; o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, a.currentTime + d);
      g.gain.exponentialRampToValueAtTime(0.4, a.currentTime + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + d + 0.25);
      o.connect(g); g.connect(a.destination);
      o.start(a.currentTime + d); o.stop(a.currentTime + d + 0.3);
    });
  }
  function bedTick() {
    if (!bed.el) return;
    const c = cur(), L = c.live, now = Date.now();
    const l = L && L.latest;
    const fresh = Boolean(l && now - l.t <= 15 * MIN);
    const ep = S.recent && S.recent.lows ? S.recent.lows[c.pid] : null;
    const low = fresh && l.mg < L.low;
    const alarm = low || Boolean(ep && !ep.acked);
    const quiet = now < bed.quietUntil;
    if (alarm && !quiet && now - bed.beepAt >= 3000) { bed.beepAt = now; beep(); }
    bed.el.classList.toggle('alarm', alarm);
    const plan = S.recent && S.recent.plan && S.recent.plan.text;
    let h = '<button class="bed-x" data-bed="close" aria-label="' + esc(t('Close')) + '">✕</button>';
    h += '<div class="bed-clock">' + esc(new Date(now).toLocaleTimeString(LOC(), { hour: 'numeric', minute: '2-digit' })) + '</div>';
    h += '<div class="bed-g">' + (l ? esc(fmt(l.mg, L.units)) + ' <span>' + (fresh ? (ARROW[l.trend] || '') : '') + '</span>' : '—') + '</div>';
    h += '<div class="bed-sub">' + esc(l ? (fresh ? ago(l.t) : t('Last reading {ago}', { ago: ago(l.t) })) : t('no reading yet')) + '</div>';
    if (alarm) {
      h += '<div class="bed-msg">' + esc(low ? t(l.mg < 55 ? 'Urgent low' : 'Low') + (plan ? ' · ' + t('Your plan: {plan}', { plan }) : '') : t('A low alert is waiting')) + '</div>';
      h += '<div class="bed-row">' + (S.me && S.me.canLog ? '<button class="btn" data-bed="ok">' + esc(t('I\'m OK')) + '</button>' : '') +
        '<button class="btn ghost" data-bed="quiet">' + esc(quiet ? t('Quiet until {time}', { time: clock(bed.quietUntil) }) : t('Quiet 10 min')) + '</button></div>';
    } else h += '<div class="bed-note">' + esc(t('Keeps the screen on. Turns red and beeps for a low. Keep the phone charging and its volume up.')) + '</div>';
    bed.el.innerHTML = h;
  }
  async function bedClick(e) {
    const b = e.target.closest('button[data-bed]'); if (!b) return;
    const what = b.dataset.bed;
    if (what === 'close') { bedClose(); return; }
    if (what === 'quiet') { bed.quietUntil = Date.now() + 10 * MIN; bedTick(); return; }
    b.disabled = true;
    try {
      const r = await api('app/ack', { method: 'POST', body: {} });
      const l = cur().live && cur().live.latest;
      bed.quietUntil = Date.now() + (l && l.mg < 55 ? 5 : 15) * MIN;      // a reading still low beeps again after that
      toast(r.text);
    } catch (x) { toast(x.message); }
    await refreshRecent();
    bedTick();
  }

  // ---------- emergency card (emergency.js; the owner's phone) ----------
  async function emergencyCard() {
    let em;
    try { em = await api('app/emergency'); } catch (e) { return card('<h2>' + t('Emergency card') + '</h2><p class="muted">' + esc(e.message) + '</p>'); }
    S.emergency = em;
    if (!em.link) store.del(K.card);
    const link = em.link ? store.get(K.card) : null;
    const c = em.card;
    let h = '<h2>' + t('Emergency card') + '</h2><p class="muted small">' + t('A page anyone can open from a QR code when you cannot speak for yourself: what you wrote, what to do for a low (your plan), the glucose now if you allow it, and whom to call.') + '</p>';
    h += '<p>' + (c.note ? esc(c.note) : '<span class="muted">' + t('No note yet.') + '</span>') + '</p>';
    h += c.contacts.length ? '<ul class="list">' + c.contacts.map((x) => '<li><span>' + esc(x.name) + '</span><span class="src">' + esc(x.phone) + '</span></li>').join('') + '</ul>' : '<p class="muted small">' + t('No one to call yet.') + '</p>';
    h += '<p class="small muted">' + esc((c.glucose ? t('Shows the glucose now.') : t('Does not show the glucose.')) + ' ' + (c.tell ? t('Opening it tells you and your family.') : t('Opening it tells no one.'))) + '</p>';
    h += '<div class="row"><button class="btn ghost" id="emEdit">' + t('Edit card') + '</button></div>';
    if (link) {
      h += '<div class="qr-box"><img id="emQr" alt="' + esc(t('QR code of the emergency card')) + '"></div>' +
        '<p class="note">' + t('Long-press the picture to save it, then set it as your lock-screen picture, or print it for your wallet.') + '</p>' +
        '<div class="row"><a class="btn ghost" href="' + esc(link) + '#preview" target="_blank" rel="noopener">' + t('Open the card') + '</a><button class="btn ghost" data-copy="' + esc(link) + '">' + t('Copy') + '</button><button class="btn ghost" id="emNew">' + t('New link') + '</button><button class="btn ghost" id="emOff">' + t('Turn off') + '</button></div>';
    } else if (em.link) {
      h += '<p class="small">' + esc(t('A card link was made on {date} (on another device). Make a new link to show its code here; the old one stops working.', { date: new Date(em.link.since).toLocaleDateString(LOC(), { month: 'short', day: 'numeric' }) })) + '</p>' +
        '<div class="row"><button class="btn" id="emNew">' + t('New link') + '</button><button class="btn ghost" id="emOff">' + t('Turn off') + '</button></div>';
    } else h += '<button class="btn" id="emNew">' + t('Make the card link') + '</button>';
    if (em.link && em.link.lastSeen) h += '<p class="note">' + esc(t('Last opened {ago}.', { ago: ago(Date.parse(em.link.lastSeen)) })) + '</p>';
    return card(h);
  }
  /** The card's QR as a picture to save (lock screen, wallet): the server draws the code, the phone adds the words. */
  async function emergencyQr() {
    const img = $('emQr'); const link = store.get(K.card);
    if (!img || !link) return;
    try {
      const r = await fetch('/app/qr', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: link }) });
      if (!r.ok) return;
      const url = URL.createObjectURL(new Blob([await r.text()], { type: 'image/svg+xml' }));
      const qr = new Image();
      qr.onload = () => {
        const cv = document.createElement('canvas'); cv.width = 600; cv.height = 780;
        const g = cv.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 780);
        g.fillStyle = '#b42318'; g.fillRect(0, 0, 600, 120);
        g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 40px system-ui, sans-serif'; g.fillText(t('MEDICAL INFORMATION'), 300, 76);
        g.drawImage(qr, 50, 150, 500, 500);
        g.fillStyle = '#1f2328'; g.font = '30px system-ui, sans-serif'; g.fillText(t('Scan for what to do'), 300, 720);
        URL.revokeObjectURL(url);
        img.src = cv.toDataURL('image/png');
      };
      qr.src = url;
    } catch (e) { /* the link buttons still work */ }
  }
  function emergencyEdit() {
    const c = (S.emergency && S.emergency.card) || { note: '', contacts: [], glucose: true, tell: true, lang: S.lang };
    const who = (k) => { const x = c.contacts[k] || {}; return '<div class="row" style="flex-wrap:nowrap"><input id="emN' + k + '" placeholder="' + esc(t('Name')) + '" value="' + esc(x.name || '') + '" maxlength="40"><input id="emP' + k + '" type="tel" inputmode="tel" placeholder="' + esc(t('Phone')) + '" value="' + esc(x.phone || '') + '" maxlength="20"></div>'; };
    sheet('<h3>' + t('Emergency card') + '</h3>' +
      '<label for="emNote">' + t('What responders should know') + '</label><textarea id="emNote" rows="3" maxlength="300" placeholder="' + esc(t('for example: Type 1 diabetes, uses insulin. Allergic to penicillin.')) + '">' + esc(c.note) + '</textarea>' +
      '<label>' + t('Whom to call (up to 3)') + '</label>' + who(0) + who(1) + who(2) +
      '<label class="check"><input type="checkbox" id="emG"' + (c.glucose ? ' checked' : '') + '> ' + t('Show the glucose now') + '</label>' +
      '<label class="check"><input type="checkbox" id="emT"' + (c.tell ? ' checked' : '') + '> ' + t('Tell me and my family when it is opened') + '</label>' +
      '<label for="emL">' + t('Card language (the reader can switch)') + '</label><select id="emL"><option value="en"' + (c.lang === 'en' ? ' selected' : '') + '>English</option><option value="es"' + (c.lang === 'es' ? ' selected' : '') + '>Español</option></select>',
      [[t('Save'), 'btn', emergencySave], [t('Cancel'), 'btn ghost', closeSheet]]);
  }
  async function emergencySave() {
    const contacts = [0, 1, 2].map((k) => ({ name: $('emN' + k).value.trim(), phone: $('emP' + k).value.trim() })).filter((x) => x.name || x.phone);
    try {
      await api('app/emergency/save', { method: 'POST', body: { note: $('emNote').value, contacts, glucose: $('emG').checked, tell: $('emT').checked, lang: $('emL').value } });
      closeSheet(); toast(t('Saved.'));
    } catch (e) { toast(e.message); return; }
    if (S.tab === 'more') renderMore();
  }
  function emergencyNew() {
    const go = async () => {
      try { const r = await api('app/emergency/new', { method: 'POST', body: { pid: cur().pid } }); store.set(K.card, location.origin + '/e/' + r.token); closeSheet(); toast(t('The card link is ready.')); }
      catch (e) { toast(e.message); return; }
      if (S.tab === 'more') renderMore();
    };
    if (!(S.emergency && S.emergency.link)) { go(); return; }
    sheet('<h3>' + t('Make a new card link?') + '</h3><p>' + t('The old QR code stops working. Replace it wherever you saved or printed it.') + '</p>', [[t('New link'), 'btn warn', go], [t('Cancel'), 'btn ghost', closeSheet]]);
  }
  function emergencyOff() {
    sheet('<h3>' + t('Turn the card off?') + '</h3><p>' + t('Its QR code stops working at once. You can make a new one later.') + '</p>', [[t('Turn off'), 'btn warn', async () => {
      try { await api('app/emergency/remove', { method: 'POST', body: {} }); store.del(K.card); closeSheet(); toast(t('The card is off.')); }
      catch (e) { toast(e.message); return; }
      if (S.tab === 'more') renderMore();
    }], [t('Cancel'), 'btn ghost', closeSheet]]);
  }

  // ---------- Report ----------
  async function renderReport() {
    const c = cur();
    const key = c.pid + ':' + S.lang;
    const r = S.report[key];
    if (!r || Date.now() - r.at > 10 * MIN) {
      main(card('<p class="muted">' + t('Making the 14-day report…') + '</p>'));
      try { S.report[key] = { at: Date.now(), data: await api('app/report?pid=' + encodeURIComponent(c.pid)) }; } catch (e) { main(card('<p>' + esc(e.message) + '</p>')); return; }
      if (S.tab !== 'report') return;
    }
    main('<div class="row noprint" style="margin-bottom:12px"><button class="btn ghost" id="print">' + t('Print or save as PDF') + '</button></div>' +
      card(reportHtml(S.report[key].data, S.lang), 'report') +
      '<p class="note noprint">' + t('For your doctor: su94r Mini → Health vault → <b>Live link for my doctor</b> makes a private link that always shows this report.') + '</p>');
    let labs = null;
    try { labs = await api('app/labs?pid=' + encodeURIComponent(c.pid)); } catch (e) { labs = null; }
    if (S.tab !== 'report' || !labs) return;
    S.labsView = labs;
    $('main').insertAdjacentHTML('beforeend', card('<h2>' + t('Lab results') + '</h2>' + (labs.labs.length ? '<ul class="list">' + labs.labs.map((l) => '<li><span class="t">' + esc(l.takenOn) + '</span><span>' + esc(l.name) + ' <b>' + esc(String(l.value)) + (l.unit ? ' ' + esc(l.unit) : '') + '</b></span>' + (labs.canEdit ? '<button data-lab-del="' + esc(l.id) + '" style="margin-left:auto">' + t('Remove') + '</button>' : '') + '</li>').join('') + '</ul>' : '<p class="muted">' + t('None yet. An A1c typed in here shows in the report and the doctor\'s link next to the GMI.') + '</p>') +
      (labs.canEdit ? '<button class="btn ghost" id="labAdd">' + t('Add a lab result') + '</button>' : '') + portalsHtml(labs), 'noprint'));
  }

  // Quest, Labcorp, LibreView and the owner's MyChart and pharmacy (workers/labs.js): links that open
  // the site; the person signs in there.
  function portalsHtml(labs) {
    const sites = (labs.portals || []).filter((p) => /^https:\/\//.test(p.url));
    if (!sites.length) return '';
    const set = labs.links && (labs.links.mychart || labs.links.pharmacy);
    return '<h2 style="margin-top:18px">' + t('Results and refills online') + '</h2><div class="row" id="portals">' +
      sites.map((p) => '<a class="btn ghost" data-portal="' + esc(p.id) + '" href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer">' + esc(p.name) + '</a>').join('') + '</div>' +
      '<p class="note">' + t('Each opens the site in a new tab; you sign in there. su94r never signs in for you.') + '</p>' +
      (labs.links ? '<button class="btn ghost" id="linksEdit">' + t(set ? 'Change MyChart or pharmacy' : 'Add your MyChart and pharmacy') + '</button>' : '');
  }
  function editLinks() {
    const v = S.labsView || {};
    const now = v.links || { mychart: '', pharmacy: '' };
    const list = v.pharmacies || [];
    const other = Boolean(now.pharmacy) && !list.some((p) => p.id === now.pharmacy);
    sheet('<h3>' + t('Your MyChart and pharmacy') + '</h3>' +
      '<label for="lkMy">' + t('Your doctor\'s MyChart address') + '</label><input id="lkMy" type="url" inputmode="url" autocomplete="off" maxlength="300" placeholder="https://mychart.example.org/MyChart/" value="' + esc(now.mychart || '') + '">' +
      '<p class="small muted">' + t('Not sure? <a href="{url}" target="_blank" rel="noopener noreferrer">Find your MyChart</a>, sign in, then copy the address from the address bar.', { url: esc(v.finder || 'https://www.mychart.org/') }) + '</p>' +
      '<label for="lkPh">' + t('Pharmacy') + '</label><select id="lkPh"><option value="">' + t('No pharmacy') + '</option>' +
      list.map((p) => '<option value="' + esc(p.id) + '"' + (p.id === now.pharmacy ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') +
      '<option value="other"' + (other ? ' selected' : '') + '>' + t('Another pharmacy') + '</option></select>' +
      '<div id="lkOther"' + (other ? '' : ' hidden') + '><label for="lkPhUrl">' + t('Its website') + '</label><input id="lkPhUrl" type="url" inputmode="url" autocomplete="off" maxlength="300" placeholder="https://" value="' + esc(other ? now.pharmacy : '') + '"></div>',
      [[t('Save'), 'btn', saveLinks], [t('Cancel'), 'btn ghost', closeSheet]]);
    $('lkPh').onchange = () => { $('lkOther').hidden = $('lkPh').value !== 'other'; };
  }
  async function saveLinks() {
    const ph = $('lkPh').value;
    const body = { mychart: $('lkMy').value, pharmacy: ph === 'other' ? $('lkPhUrl').value : ph };
    try { await api('app/links', { method: 'POST', body }); closeSheet(); toast(t('Saved.')); }
    catch (e) { toast(e.message); return; }
    if (S.tab === 'report') renderReport();
  }

  function editLab() {
    const today = new Date(); const iso = new Date(today.getTime() - today.getTimezoneOffset() * 60e3).toISOString().slice(0, 10);
    sheet('<h3>' + t('Add a lab result') + '</h3><label for="labKind">' + t('Test') + '</label><select id="labKind"><option value="a1c">A1c (%)</option><option value="other">' + t('Another test') + '</option></select>' +
      '<div id="labOther" hidden><label for="labName">' + t('Name') + '</label><input id="labName" maxlength="40" placeholder="' + esc(t('for example LDL cholesterol')) + '"><label for="labUnit">' + t('Unit') + '</label><input id="labUnit" maxlength="16" placeholder="' + esc(t('for example mg/dL')) + '"></div>' +
      '<label for="labValue">' + t('Result') + '</label><input id="labValue" type="number" inputmode="decimal" step="any"><label for="labDate">' + t('Date of the test') + '</label><input id="labDate" type="date" value="' + iso + '">',
      [[t('Save'), 'btn', saveLab], [t('Cancel'), 'btn ghost', closeSheet]]);
    $('labKind').onchange = () => { $('labOther').hidden = $('labKind').value !== 'other'; };
  }
  async function saveLab() {
    const body = { pid: cur().pid, kind: $('labKind').value, name: $('labName').value, unit: $('labUnit').value, value: $('labValue').value, takenOn: $('labDate').value };
    try { await api('app/labs/save', { method: 'POST', body }); closeSheet(); toast(t('Saved. It shows in the report.')); }
    catch (e) { toast(e.message); return; }
    S.report = {};
    if (S.tab === 'report') renderReport();
  }
  async function removeLab(id) {
    try { await api('app/labs/remove', { method: 'POST', body: { pid: cur().pid, id } }); toast(t('Removed.')); }
    catch (e) { toast(e.message); return; }
    S.report = {};
    if (S.tab === 'report') renderReport();
  }

  // ---------- medals (workers/medals.js) ----------
  // [icon, name in the app, name on a shared picture: nothing about health numbers].
  const MEDAL_INFO = {
    range3: ['🎯', '3 days in range'], range7: ['🎯', '7-day in-range streak'], range14: ['🎯', '14-day in-range streak'], range30: ['🏆', '30-day in-range streak'],
    nolow7: ['🛡️', 'A week with no lows'], nolow30: ['🛡️', '30 days with no lows'],
    week150: ['🏃', '150 active minutes in a week'], active3: ['🏃', '3 active days in a row'], active7: ['🏃', '7 active days in a row'], active30: ['🏅', '30 active days in a row'],
    down1: ['⚖️', 'Down 1%', 'Weight milestone'], down2: ['⚖️', 'Down 2.5%', 'Weight milestone'], down5: ['⚖️', 'Down 5%', 'Weight milestone'], down10: ['⚖️', 'Down 10%', 'Weight milestone'],
    held: ['💪', 'Held it for 4 weeks', 'Kept the weight off'],
    meals7: ['📝', 'Meals logged 7 days in a row'], sensorcheck: ['🩸', 'Sensor checked with a meter'], days30: ['📅', '30 days with su94r'],
  };
  const FULLSCRIPT = 'https://us.fullscript.com/login';
  const medalIcon = (id) => (MEDAL_INFO[id] || ['🏅'])[0];
  const medalTitle = (id) => t((MEDAL_INFO[id] || ['', id])[1]);
  const medalShareTitle = (id) => t((MEDAL_INFO[id] || [])[2] || (MEDAL_INFO[id] || ['', id])[1]);
  const medalDate = (d) => { const x = new Date(d + 'T12:00:00'); return isNaN(x.getTime()) ? d : x.toLocaleDateString(LOC(), { month: 'short', day: 'numeric' }); };
  const medalKey = (m) => m.id + ':' + (m.count || 1);
  function medalProgress(n) {
    if (n.id === 'week150') return t('{have} of 150 min this week', { have: n.have });
    if (/^down/.test(n.id)) return t('{have}% of {need}% down', { have: n.have, need: n.need });
    return t('{have} of {need} days', { have: n.have, need: n.need });
  }
  async function loadMedals(force) {
    const pid = cur().pid;
    if (!pid || S.medalsLoading === pid) return;
    if (!force && S.medals && S.medals.pid === pid && Date.now() - S.medals.at < 30 * MIN) return;
    if (!force && S.medalsFail && Date.now() - S.medalsFail < 5 * MIN) return;
    S.medalsLoading = pid;
    let data = null;
    try { data = await api('app/medals?pid=' + encodeURIComponent(pid)); } catch (e) { S.medalsFail = Date.now(); }
    S.medalsLoading = null;
    if (!data) return;
    S.medals = { pid, at: Date.now(), data };
    // A phone that has not seen this person's medals yet takes the current ones as seen: no party for old ones.
    const seen = readJson(K.medals) || {};
    if (!seen[pid]) { seen[pid] = data.earned.map(medalKey); store.set(K.medals, JSON.stringify(seen)); }
    if (S.tab === 'now') renderNow(); else if (S.tab === 'history' && !S.dayView) renderHistory();
  }
  function newMedals() {
    const m = S.medals && S.medals.pid === cur().pid ? S.medals.data : null;
    if (!m) return [];
    const seen = (readJson(K.medals) || {})[S.medals.pid] || [];
    return m.earned.filter((x) => seen.indexOf(medalKey(x)) < 0);
  }
  function markMedalsSeen() {
    if (!S.medals) return;
    const seen = readJson(K.medals) || {};
    seen[S.medals.pid] = S.medals.data.earned.map(medalKey);
    store.set(K.medals, JSON.stringify(seen));
  }
  function medalsCard() {
    loadMedals();
    const m = S.medals && S.medals.pid === cur().pid ? S.medals.data : null;
    if (!m) return '';
    markMedalsSeen();
    let h = '<h2>' + t('Medals') + '</h2>';
    h += m.earned.length ? '<div class="medals">' + m.earned.map((x) => '<button class="medal" data-medal="' + esc(x.id) + '"><span class="mi">' + medalIcon(x.id) + '</span><b>' + esc(medalTitle(x.id)) + '</b><span class="md">' + esc(x.count > 1 ? t('{n} times', { n: x.count }) : medalDate(x.on)) + '</span></button>').join('') + '</div>'
      : '<p class="muted small">' + t('No medals yet. The first ones come quickly:') + '</p>';
    if (m.next.length) h += '<h3 class="mh">' + t('Next') + '</h3><ul class="list nextm">' + m.next.map((n) => '<li><span class="mi2">' + medalIcon(n.id) + '</span><span class="nm"><span>' + esc(medalTitle(n.id)) + '</span><span class="prog"><i style="width:' + Math.max(0, Math.min(100, Math.round((n.have / n.need) * 100))) + '%"></i></span><span class="small muted">' + esc(medalProgress(n)) + '</span></span></li>').join('') + '</ul>';
    return card(h + '<p class="note">' + t('Medals celebrate habits, worked out from what is logged. Nothing is shared unless you tap Share.') + '</p>');
  }
  function medalSheet(id) {
    const m = S.medals && S.medals.data;
    const x = m && m.earned.find((e) => e.id === id);
    if (!x) return;
    const buttons = m.canShare ? [[t('Share'), 'btn', () => shareMedal(id)]] : [];
    buttons.push([t('Close'), 'btn ghost', closeSheet]);
    sheet('<div style="text-align:center"><div style="font-size:72px;line-height:1.1">' + medalIcon(id) + '</div><h3>' + esc(medalTitle(id)) + '</h3><p class="muted small">' + esc(t('Earned {date}', { date: medalDate(x.on) })) + (x.count > 1 ? ' · ' + esc(t('{n} times', { n: x.count })) : '') + '</p></div>', buttons);
  }
  // A picture of the medal (its name only: no readings, percentages, weights or dates) through the
  // phone's share sheet; where a browser cannot share pictures, it is saved instead.
  async function shareMedal(id) {
    const title = medalShareTitle(id);
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1080;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 1080, 1080); bg.addColorStop(0, '#0b3d2e'); bg.addColorStop(1, '#1a7f37');
    g.fillStyle = bg; g.fillRect(0, 0, 1080, 1080);
    g.fillStyle = 'rgba(255,255,255,.10)'; g.beginPath(); g.arc(540, 420, 250, 0, Math.PI * 2); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '250px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.fillText(medalIcon(id), 540, 430);
    g.fillStyle = '#ffffff'; g.font = '700 64px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
    wrapText(g, title, 540, 800, 920, 78);
    g.fillStyle = 'rgba(255,255,255,.78)'; g.font = '500 40px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'; g.fillText(t('su94r medal'), 540, 990);
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    if (!blob) { toast(t('Could not make the picture.')); return; }
    const file = new File([blob], 'su94r-medal.png', { type: 'image/png' });
    const text = t('I earned a su94r medal: {title} 🏅', { title });
    try {
      if (navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text }); closeSheet(); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'su94r-medal.png';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    closeSheet(); toast(t('Picture saved. Post it from your photos.'));
  }
  function wrapText(g, text, x, y, max, lh) {
    const lines = []; let line = '';
    for (const w of String(text).split(' ')) { const next = line ? line + ' ' + w : w; if (line && g.measureText(next).width > max) { lines.push(line); line = w; } else line = next; }
    if (line) lines.push(line);
    const shown = lines.slice(0, 3);
    shown.forEach((l, i) => g.fillText(l, x, y + (i - (shown.length - 1) / 2) * lh));
  }

  // ---------- supplements (workers/supplements.js), often a Fullscript plan ----------
  function suppSheet(id) {
    const s = ((S.supps && S.supps.items) || []).find((x) => x.id === id) || { name: '', dose: '', times: [], runsOut: '', fullscript: true };
    const buttons = [[t('Save'), 'btn', () => saveSupp(id)]];
    if (id) buttons.push([t('Remove'), 'btn warn', () => removeSupp(id)]);
    buttons.push([t('Cancel'), 'btn ghost', closeSheet]);
    sheet('<h3>' + t(id ? 'Edit supplement' : 'Add a supplement') + '</h3>' +
      '<label for="spName">' + t('Name') + '</label><input id="spName" maxlength="60" placeholder="' + esc(t('for example Vitamin D3')) + '" value="' + esc(s.name) + '">' +
      '<label for="spDose">' + t('Dose') + '</label><input id="spDose" maxlength="40" placeholder="' + esc(t('for example 1 capsule')) + '" value="' + esc(s.dose || '') + '">' +
      '<label for="spTimes">' + t('Times (for reminders)') + '</label><input id="spTimes" maxlength="40" placeholder="' + esc(t('for example 8:00, 20:00')) + '" value="' + esc((s.times || []).join(', ')) + '">' +
      '<label for="spOut">' + t('Runs out on (optional)') + '</label><input id="spOut" type="date" value="' + esc(s.runsOut || '') + '">' +
      '<label class="check"><input id="spFs" type="checkbox"' + (s.fullscript !== false ? ' checked' : '') + '> ' + t('From my Fullscript plan') + '</label>', buttons);
  }
  async function saveSupp(id) {
    const body = { id: id || undefined, name: $('spName').value, dose: $('spDose').value, times: $('spTimes').value, runsOut: $('spOut').value, fullscript: $('spFs').checked };
    try { await api('app/supplements/save', { method: 'POST', body }); closeSheet(); toast(t('Saved.')); } catch (e) { toast(e.message); return; }
    S.medsList = null;
    if (S.tab === 'more') renderMore();
  }
  async function removeSupp(id) {
    try { await api('app/supplements/remove', { method: 'POST', body: { id } }); closeSheet(); toast(t('Removed.')); } catch (e) { toast(e.message); return; }
    S.medsList = null;
    if (S.tab === 'more') renderMore();
  }

  // ---------- More ----------
  async function renderMore() {
    const role = (S.me && S.me.role) || store.get(K.role) || 'me';
    const ns = store.get(K.ns), base = location.origin;
    const { standalone, ios } = installEnv();
    const copy = (v) => ' <button class="btn ghost" style="padding:4px 10px" data-copy="' + esc(v) + '">' + t('Copy') + '</button>';
    const install = installMoreHtml();
    let html = '';
    if (S.justLinked) html += '<div class="banner stale" style="margin:0 0 12px">' + t('This phone is linked. Turn on its low alerts below, and install the app.') + '</div>';
    if (!standalone) html += card('<h2>' + t('Install') + '</h2>' + install, 'medalc');
    const ps = await pushState();
    if (S.tab !== 'more') return;
    let pc = '<h2>' + t('Low alerts in this app') + '</h2>';
    if (ps === 'unsupported') pc += '<p>' + (ios && !standalone ? t('On iPhone, install the app first (Safari: Share → <b>Add to Home Screen</b>), open it from the home screen, then turn alerts on here.') : t('This browser cannot show alerts from the app. Use ntfy or Telegram below.')) + '</p>';
    else if (ps === 'denied') pc += '<p>' + t('Notifications are blocked for su94r on this phone. Allow them in the phone\'s settings, then come back here.') + '</p>';
    else if (ps === 'on') pc += '<p>' + t('On.') + ' ' + (role === 'family' ? t('This phone rings when a low is not handled (once the owner switches on “Tell caregivers too”).') : t('This phone rings for every low until “I\'m OK”, for Low soon and for sensor warnings.')) + '</p><div class="row"><button class="btn ghost" id="pushTest">' + t('Send a test') + '</button><button class="btn ghost" id="pushOff">' + t('Turn off') + '</button></div>';
    else pc += '<p>' + (role === 'family' ? t('Ring this phone when a low is not handled.') : t('Ring this phone for lows, with an “I\'m OK” button. No other app needed.')) + '</p><button class="btn" id="pushOn">' + t('Ring for lows on this phone') + '</button>';
    pc += '<p class="note">' + t('Your phone\'s silent and Do Not Disturb settings still apply; for nights, let su94r (or Chrome) through.') + '</p>';
    html += card(pc);
    if (role === 'me') { const c = await loadCover(); if (S.tab !== 'more') return; if (c) html += coverCard(c); }
    html += card('<h2>' + t('Language') + '</h2><div class="segm" role="group" aria-label="' + t('Language') + '"><button data-lang="en" aria-pressed="' + (S.lang === 'en') + '">English</button><button data-lang="es" aria-pressed="' + (S.lang === 'es') + '">Español</button></div>');
    if (standalone) html += card('<h2>' + t('Install') + '</h2>' + install);
    if (!S.extras) { try { S.extras = await api('share/extras'); } catch (e) { S.extras = {}; } }
    const x = S.extras || {}, a = x.alerts;
    let alerts = '<h2>' + t('Also on ntfy or Telegram') + '</h2>';
    if (a) {
      alerts += '<p>' + (a.role === 'family' ? t('You are told when a low is not handled.') + (a.on ? '' : t(' The owner has not switched family alerts on yet.')) : t('The same alerts as the owner: every low, repeated until “I\'m OK”.')) + t(' The same alerts can also come through <b>ntfy</b> (free) or Telegram.') + '</p>' +
        '<p><a class="btn" href="ntfy://' + esc(a.url.replace(/^https?:\/\//, '')) + '">' + t('Subscribe in ntfy') + '</a> <a class="btn ghost" href="' + esc(a.url) + '">' + t('Open in the browser') + '</a></p>' +
        '<p class="muted small">' + t('Get ntfy:') + ' <a href="https://play.google.com/store/apps/details?id=io.heckel.ntfy">Play Store</a> · <a href="https://apps.apple.com/app/ntfy/id1625396347">App Store</a>. ' + t('Or in ntfy tap + and paste') + ' <code>' + esc(a.topic) + '</code>' + copy(a.topic) + '</p>';
    } else alerts += '<p class="muted">' + t('Low alerts are not set up on the server yet: su94r Mini → Health vault → Low alerts.') + '</p>';
    if (x.telegram) alerts += '<p>' + t('Prefer Telegram? <a class="btn ghost" href="{url}">Open in Telegram</a> then press <b>Start</b>. The link works once, for 15 minutes.', { url: esc(x.telegram) }) + '</p>';
    html += card(alerts);
    if (ns) html += card('<h2>' + t('Watch and widgets') + '</h2><p>' + t('In <b>GlucoDataHandler</b> (free, also on the Pixel Watch): Sources → Nightscout, with this address and token.') + '</p><p class="small"><code>' + esc(base) + '/ns</code>' + copy(base + '/ns') + '</p><p class="small"><code>' + esc(ns) + '</code>' + copy(ns) + '</p>');
    if (role === 'me') {
      let phones = null;
      try { phones = (await api('app/phones')).phones; } catch (e) { /* shown below */ }
      if (S.tab !== 'more') return;
      html += card('<h2>' + t('Family phones') + '</h2>' + (phones == null ? '<p class="muted">' + t('Could not load the family phones.') + '</p>'
        : !phones.length ? '<p class="muted">' + t('No family phones linked yet. Make a family code in su94r Mini → Share to another phone.') + '</p>'
          : '<p class="muted small">' + t('A family member who lives with you can log doses and meals too. Their doses get the same double-dose check.') + '</p><ul class="list">' +
            phones.map((p) => '<li><span>' + esc(p.name) + '</span><span class="src">' + t(p.canLog ? 'can log' : 'reads only') + '</span><button data-allow="' + esc(p.id) + '" data-on="' + (p.canLog ? '0' : '1') + '">' + t(p.canLog ? 'Stop logging' : 'Allow logging') + '</button></li>').join('') + '</ul>'));
    }
    if (role === 'me') {
      const em = await emergencyCard();
      if (S.tab !== 'more') return;
      html += em;
    }
    const calc = await calendarCard(role);
    if (S.tab !== 'more') return;
    html += calc;
    let sup = null;
    try { sup = await api('app/supplies?pid=' + encodeURIComponent(cur().pid)); } catch (e) { sup = null; }
    if (S.tab !== 'more') return;
    if (sup) {
      const items = sup.items || [];
      S.supplies = items;
      html += card('<h2>' + t('Supplies') + '</h2>' + (items.length ? '<ul class="list">' + items.map((s) => '<li><span>' + esc(supplyLabel(s.item)) + '</span><span class="src" style="' + (s.low || s.refillDue ? 'color:var(--h);font-weight:600' : '') + '">' + esc(t('{n} {u} left', { n: s.left, u: s.item === 'sensors' ? t('sensors') : t('units') })) + (s.daysLeft != null ? ' · ~' + s.daysLeft + ' d' : '') + (s.refillOn ? ' · ' + esc(t('refill {date}', { date: s.refillOn })) : '') + '</span>' + (sup.canEdit ? '<button data-supply="' + esc(s.item) + '">' + t('Edit') + '</button>' : '') + '</li>').join('') + '</ul>' : '<p class="muted">' + t('Nothing tracked yet.') + '</p>') +
        (sup.canEdit && items.length < 6 ? '<button class="btn ghost" data-supply="">' + t('Add insulin or sensors') + '</button>' : '') +
        '<p class="note">' + t('Counts down as doses are logged (pen priming is not counted) and as new sensors start. su94r reminds you by day when it runs low or a refill is due.') + '</p>');
    }
    let sp = null;
    try { sp = await api('app/supplements'); } catch (e) { sp = null; }
    if (S.tab !== 'more') return;
    if (sp) {
      S.supps = sp;
      html += card('<h2>' + t('Supplements') + '</h2>' + (sp.items.length ? '<ul class="list" id="suppList">' + sp.items.map((s) => '<li><span><b>' + esc(s.name) + '</b>' + (s.dose ? ' · ' + esc(s.dose) : '') + '<span class="small muted" style="display:block">' + esc([(s.times || []).join(', '), s.runsOut ? t('runs out {date}', { date: medalDate(s.runsOut) }) : '', s.fullscript ? 'Fullscript' : ''].filter(Boolean).join(' · ')) + '</span></span>' + (sp.canEdit ? '<button data-supp="' + esc(s.id) + '" style="margin-left:auto">' + t('Edit') + '</button>' : '') + '</li>').join('') + '</ul>' : '<p class="muted small">' + t('None yet. Add what your Fullscript plan (or doctor) says; reminders work like pills.') + '</p>') +
        '<div class="row" style="margin-top:8px">' + (sp.canEdit && sp.items.length < 30 ? '<button class="btn ghost" data-supp="">' + t('Add a supplement') + '</button>' : '') + '<a class="btn ghost" id="fsLink" href="' + esc(sp.fullscript || FULLSCRIPT) + '" target="_blank" rel="noopener noreferrer">' + t('Reorder on Fullscript') + '</a></div>' +
        '<p class="note">' + t('An hour after each time, if nothing is logged, a reminder with “Taken”. su94r cannot sign in to Fullscript; reorder there.') + '</p>');
    }
    html += card('<h2>' + t('Export') + '</h2><p class="small">' + t('A spreadsheet (CSV) of the last 90 days: readings, insulin, carbs, notes, meter readings, ketones, weight, exercise and pills. For a PDF, print the report from the Report tab.') + '</p><button class="btn ghost" id="exportBtn">' + t('Download the spreadsheet') + '</button>');
    html += card('<h2>' + t('This phone') + '</h2><p>' + (role === 'family' ? (S.me && S.me.canLog ? t('A family member\'s phone: it reads and logs (the owner allowed it).') : t('A family member\'s phone: it reads; the owner can allow it to log.')) : t('Your own phone: it reads and logs.')) + (S.me && S.me.name ? esc(t(' Named “{name}” in su94r Mini.', { name: S.me.name })) : '') + '</p>' +
      '<button class="btn ghost" id="unlink">' + t('Unlink this phone') + '</button>');
    html += '<p class="note" style="text-align:center">' + t('su94r · not a medical device. Readings come from LibreLinkUp and can be a few minutes behind.') + '</p>';
    main(html);
    emergencyQr();
  }

  // ---------- navigation and events ----------
  function show(tab) {
    if (['now', 'history', 'log', 'report', 'more'].indexOf(tab) < 0) tab = 'now';
    if (tab !== 'more') S.justLinked = false;
    S.tab = tab; store.set(K.tab, tab);
    document.querySelectorAll('#tabs button').forEach((b) => { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    window.scrollTo(0, 0);
    ({ now: renderNow, history: renderHistory, log: renderLog, report: renderReport, more: renderMore })[tab]();
    if (tab === 'log' || tab === 'more') {
      const before = S.me && S.me.canLog;
      api('app/me').then((me) => { S.me = me; store.set(K.me, JSON.stringify(me)); if (S.tab === tab && me.canLog !== before) show(tab); }).catch(() => {});
    }
  }
  /** Switches this phone's language; the server's words follow on the next request. */
  function setLang(lang) {
    if (lang !== 'en' && lang !== 'es') return;
    S.lang = lang; store.set(K.lang, lang);
    S.patterns = null; S.heard = '';
    chrome(); status();
    if (store.get(K.token)) {
      // App alerts in the same language (the server keeps it with this phone's subscription).
      pushState().then((ps) => { if (ps === 'on') pushOn().catch(() => {}); });
      show(S.tab);
    } else welcome();
  }
  $('tabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) show(b.dataset.tab); });
  $('people').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-pid]'); if (!b) return;
    S.pid = b.dataset.pid; store.set(K.pid, S.pid); S.dayView = null; S.trend = null; loadTrend();
    renderPeople(); show(S.tab);
  });
  $('main').addEventListener('click', (e) => {
    const el = e.target.closest('button,a'); if (!el) return;
    const d = el.dataset;
    if (d.lang) setLang(d.lang);
    else if (d.range) { S.range = Number(d.range); store.set(K.range, d.range); renderNow(); }
    else if (d.days !== undefined) { S.days = Number(d.days); store.set(K.days, String(S.days)); S.dayView = null; renderHistory(); }
    else if (d.day) { S.dayView = d.day; renderHistory(); }
    else if (d.back) { S.dayView = null; renderHistory(); }
    else if (d.kind) { S.log.kind = d.kind; S.log.amount = 0; S.log.meal = null; S.log.mealName = ''; S.chk.value = ''; S.chk.label = ''; renderLog(); }
    else if (d.step) setAmount(S.log.amount + Number(d.step) * (S.log.kind === 'carbs' ? 5 : 0.5));
    else if (d.amount) setAmount(Number(d.amount));
    else if (d.ago !== undefined) { S.log.ago = Number(d.ago); renderLog(); }
    else if (el.id === 'logBtn') askToLog();
    else if (el.id === 'noteBtn') saveNote();
    else if (el.id === 'chkBtn') { el.disabled = true; saveCheck(); }
    else if (el.id === 'exportBtn') exportCsvFile(el);
    else if (el.id === 'exportLocalBtn') exportLocalCsv();
    else if (d.chkdel) removeCheck(d.chkdel);
    else if (d.ktype) { S.chk.ketone = d.ktype; S.chk.value = ''; S.chk.label = ''; renderLog(); }
    else if (d.klabel) { S.chk.label = d.klabel; renderLog(); }
    else if (d.mlabel) { S.chk.label = d.mlabel; renderLog(); }
    else if (d.wunit) { store.set(K.wunit, d.wunit); renderLog(); }
    else if (d.act) { S.chk.act = d.act; if ($('chkValue')) S.chk.value = $('chkValue').value; renderLog(); }
    else if (d.mins) { S.chk.value = d.mins; renderLog(); }
    else if (el.id === 'scanBtn') scan();
    else if (d.tag) { const i = S.note.tags.indexOf(d.tag); if (i >= 0) S.note.tags.splice(i, 1); else S.note.tags.push(d.tag); if ($('noteText')) S.note.text = $('noteText').value; renderLog(); }
    else if (d.fav !== undefined) { const f = S.meals && S.meals.list[Number(d.fav)]; if (f) { S.log.amount = f.carbs; S.log.mealName = f.name; S.log.meal = null; renderLog(); } }
    else if (d.favdel) { api('app/meals/remove', { method: 'POST', body: { id: d.favdel, pid: cur().pid } }).then(() => { S.meals = null; S.log.mealName = ''; renderLog(); }).catch((x) => toast(x.message)); }
    else if (d.edit) editEntry(d.edit);
    else if (d.notedel) removeNote(d.notedel);
    else if (el.id === 'micBtn') listen(el);
    else if (el.id === 'labAdd') editLab();
    else if (el.id === 'linksEdit') editLinks();
    else if (d.medal) medalSheet(d.medal);
    else if (d.medalShare) shareMedal(d.medalShare);
    else if (el.id === 'medalsSee') { markMedalsSeen(); show('history'); }
    else if (el.id === 'medalsOk') { markMedalsSeen(); renderNow(); }
    else if (d.supp !== undefined) suppSheet(d.supp);
    else if (d.labDel) removeLab(d.labDel);
    else if (d.undo) undo(d.undo);
    else if (d.supply !== undefined) editSupply(d.supply);
    else if (d.treatG) { S.treatGrams = Number(d.treatG); renderNow(); }
    else if (el.id === 'treatBtn') askToTreat(Number(d.g));
    else if (el.id === 'ackBtn') sendAck();
    else if (d.modeAsk) askMode(d.modeAsk);
    else if (d.mode) setMode(d.mode);
    else if (el.id === 'bedBtn') bedOpen();
    else if (el.id === 'emEdit') emergencyEdit();
    else if (el.id === 'goalBtn') askGoal();
    else if (d.tz) { el.disabled = true; api('app/timezone', { method: 'POST', body: { tz: d.tz } }).then((r) => { toast(r.text); return refreshRecent(); }).catch((x) => toast(x.message)); }
    else if (el.id === 'tzSkip') { try { store.set(K.tzSkip, Intl.DateTimeFormat().resolvedOptions().timeZone + '|' + new Date().toDateString()); } catch (x) { /* fine */ } renderNow(); }
    else if (el.id === 'drillBtn') { el.disabled = true; drill(); }
    else if (el.id === 'driveBtn') driveSheet();
    else if (el.id === 'morningOk') { S.morningSeen = true; renderNow(); }
    else if (el.id === 'visitAdd') addVisit();
    else if (d.visitdel) { api('app/appointments/remove', { method: 'POST', body: { id: d.visitdel, pid: cur().pid } }).then(() => { toast(t('Removed.')); if (S.tab === 'more') renderMore(); }).catch((x) => toast(x.message)); }
    else if (el.id === 'calNew') calendarNew();
    else if (el.id === 'calOff') calendarOff();
    else if (el.id === 'emNew') emergencyNew();
    else if (el.id === 'emOff') emergencyOff();
    else if (el.id === 'pushOn') { el.disabled = true; pushOn().then(() => toast(t('Alerts are on. Send a test to hear one.'))).catch((x) => toast(x.message)).then(() => loadCover()).then(() => { if (S.tab === 'more') renderMore(); else if (S.tab === 'now') renderNow(); }); }
    else if (el.id === 'pushOff') { el.disabled = true; pushOff().then(() => toast(t('App alerts are off on this phone.'))).catch((x) => toast(x.message)).then(() => { if (S.tab === 'more') renderMore(); }); }
    else if (el.id === 'pushTest') { el.disabled = true; api('app/push/test', { method: 'POST', body: {} }).then(() => toast(t('Test sent. It should ring in a few seconds.'))).catch((x) => toast(x.message)).then(() => { el.disabled = false; }); }
    else if (d.allow) {
      el.disabled = true;
      api('app/phones/allow', { method: 'POST', body: { id: d.allow, canLog: d.on === '1' } })
        .then(() => toast(t(d.on === '1' ? 'That phone can log now.' : 'That phone reads only now.')))
        .catch((x) => toast(x.message))
        .then(() => { if (S.tab === 'more') renderMore(); });
    }
    else if (el.id === 'print') window.print();
    else if (el.id === 'install' && S.installEvt) { S.installEvt.prompt(); S.installEvt = null; if (S.tab === 'now') renderNow(); else if (S.tab === 'more') renderMore(); }
    else if (el.id === 'installSkip') { store.set(K.installSkip, '1'); if (S.tab === 'now') renderNow(); }
    else if (el.id === 'unlink') {
      sheet('<h3>' + t('Unlink this phone?') + '</h3><p>' + t('It stops showing the glucose here. To link it again, scan a new code from su94r Mini.') + '</p>',
        [[t('Unlink'), 'btn warn', () => { closeSheet(); [K.token, K.role, K.ns, K.last, K.me].forEach((k) => store.del(k)); welcome(); }], [t('Cancel'), 'btn ghost', closeSheet]]);
    } else if (d.copy && navigator.clipboard) navigator.clipboard.writeText(d.copy).then(() => { el.textContent = t('Copied'); }).catch(() => {});
  });
  $('main').addEventListener('input', (e) => {
    if (e.target.id === 'chkValue') S.chk.value = e.target.value;
    if (e.target.id === 'chkLabel') S.chk.label = e.target.value;
    if (e.target.id === 'noteText') { S.note.text = e.target.value; const b = $('noteBtn'); if (b) b.disabled = !(S.note.tags.length || S.note.text.trim()); }
  });
  $('main').addEventListener('change', (e) => {
    if (e.target.id === 'otherKind' && e.target.value) { S.log.kind = e.target.value; S.log.amount = 0; S.log.meal = null; renderLog(); }
    if (e.target.id === 'photo' && e.target.files && e.target.files[0]) photo(e.target.files[0]);
  });
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); S.installEvt = e; if (S.tab === 'more') renderMore(); else if (S.tab === 'now' && !$('sheet')) renderNow(); });
  window.addEventListener('appinstalled', () => { S.installEvt = null; store.set(K.installSkip, '1'); if (S.tab === 'more') renderMore(); else if (S.tab === 'now' && !$('sheet')) renderNow(); });

  async function boot() {
    chrome();
    const ackParam = /[?&]ack=([0-9a-f]{32})/.exec(location.search || '');
    if (ackParam) { S.pendingAck = '/night/ack?t=' + ackParam[1]; S.tab = 'now'; try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* fine */ } }
    if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => {
      const ack = e.data && e.data.ack;
      if (ack && /^\/night\/ack\?t=[0-9a-f]{32}$/.test(ack)) { S.pendingAck = ack; show('now'); }
    });
    try { await join(); } catch (e) { welcome(e.message); return; }
    if (!store.get(K.token)) { welcome(); return; }
    $('tabs').hidden = false;
    try { S.me = await api('app/me'); store.set(K.me, JSON.stringify(S.me)); } catch (e) {
      if (!store.get(K.token)) return;
      S.me = readJson(K.me);
    }
    renderPeople();
    await refreshLive();
    await refreshRecent();
    show(S.justLinked ? 'more' : S.tab);
    loadTrend().then(() => { if (S.tab === 'now' && !$('sheet')) renderNow(); });
    loadCover().then(() => { if (S.tab === 'now' && !$('sheet')) renderNow(); });
    setInterval(loadCover, 30 * MIN);
    setInterval(() => loadTrend(true), 30 * MIN);
    setInterval(refreshLive, 60e3);
    setInterval(refreshRecent, 120e3);
    setInterval(() => { status(); if (S.tab === 'now' && !$('sheet')) renderNow(); }, 15e3);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { refreshLive(); refreshRecent(); } });
    window.addEventListener('online', () => { flushQueue(); refreshLive(); });
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/app/sw.js', { scope: '/app/' }).catch(() => {});
  boot();
})();
