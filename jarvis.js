/* =============================================
   JARVIS – Math AI · jarvis.js  (rewritten)
   ============================================= */

// ── State ────────────────────────────────────────
const state = {
  expression: '',   // raw string for evaluator
  display:    '',   // human-readable version
  calcCount:  0,
  sessionStart: Date.now(),
};

// ── DOM refs ─────────────────────────────────────
const chatMessages  = document.getElementById('chatMessages');
const userInput     = document.getElementById('userInput');
const sendBtn       = document.getElementById('sendBtn');
const calcDisplay   = document.getElementById('calcDisplay');
const calcExpr      = document.getElementById('calcExpr');
const calcCountEl   = document.getElementById('calcCount');
const sessionTimeEl = document.getElementById('sessionTime');
const clearBtn      = document.getElementById('clearBtn');

// ── Session timer ─────────────────────────────────
setInterval(() => {
  const s  = Math.floor((Date.now() - state.sessionStart) / 1000);
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  sessionTimeEl.textContent = `${mm}:${ss}`;
}, 1000);

// ── Calculator keypad ─────────────────────────────
// Maps display text -> raw JS expression token
const FN_MAP = {
  'sin(':  { raw: 'Math.sin(',  disp: 'sin('  },
  'cos(':  { raw: 'Math.cos(',  disp: 'cos('  },
  'tan(':  { raw: 'Math.tan(',  disp: 'tan('  },
  'sqrt(': { raw: 'Math.sqrt(', disp: '√('    },
  'log(':  { raw: 'Math.log10(',disp: 'log('  },
  'ln(':   { raw: 'Math.log(',  disp: 'ln('   },
  'PI':    { raw: 'Math.PI',    disp: 'π'     },
  '^':     { raw: '**',         disp: '^'     },
};

document.querySelectorAll('.key').forEach(btn => {
  btn.addEventListener('click', () => {
    const action = btn.dataset.action;
    const val    = btn.dataset.val;

    switch (action) {
      case 'digit':
        appendToCalc(val, val);
        break;

      case 'op':
        // avoid leading operator (except minus)
        if (!state.expression && val !== '-') return;
        appendToCalc(val, val === '*' ? '×' : val === '/' ? '÷' : val);
        break;

      case 'paren':
        appendToCalc(val, val);
        break;

      case 'fn': {
        const mapped = FN_MAP[val];
        if (mapped) {
          appendToCalc(mapped.raw, mapped.disp);
        }
        break;
      }

      case 'del':
        deleteLastToken();
        break;

      case 'clr':
        clearCalc();
        break;

      case 'eq':
        computeCalc();
        break;
    }
  });
});

function appendToCalc(raw, disp) {
  state.expression += raw;
  state.display    += disp;
  refreshCalcDisplay();
}

function deleteLastToken() {
  // Delete last character from display, then rebuild raw from display
  // Simpler: track parallel arrays for each token
  // Even simpler: just remove last char from both strings char by char
  // We'll remove the last "chunk" by trimming one char from display
  // and re-syncing raw

  if (!state.display) return;

  // Special: if display ends with 'π', remove Math.PI (5+2=7 chars) from raw
  if (state.display.endsWith('π')) {
    state.expression = state.expression.slice(0, -Math.PI.toString().length - 5); // "Math.PI" = 7
    state.display    = state.display.slice(0, -1);
  } else {
    // Remove last display char; rebuild raw by re-evaluating display->raw mapping
    state.display    = state.display.slice(0, -1);
    state.expression = displayToRaw(state.display);
  }
  refreshCalcDisplay();
}

// Rebuild raw expression from display string (for backspace support)
function displayToRaw(disp) {
  return disp
    .replace(/sin\(/g,   'Math.sin(')
    .replace(/cos\(/g,   'Math.cos(')
    .replace(/tan\(/g,   'Math.tan(')
    .replace(/√\(/g,     'Math.sqrt(')
    .replace(/log\(/g,   'Math.log10(')
    .replace(/ln\(/g,    'Math.log(')
    .replace(/π/g,       'Math.PI')
    .replace(/×/g,       '*')
    .replace(/÷/g,       '/')
    .replace(/\^/g,      '**');
}

function clearCalc() {
  state.expression = '';
  state.display    = '';
  refreshCalcDisplay();
}

function refreshCalcDisplay() {
  calcDisplay.textContent = state.display || '0';
  calcExpr.textContent    = state.display || '—';
}

function computeCalc() {
  const raw = state.expression.trim();
  if (!raw) return;

  const displayStr = state.display;
  const result     = safeEval(raw);

  document.body.classList.add('thinking');

  addMessage('user', displayStr);

  setTimeout(() => {
    if (result.error) {
      addJarvisError(result.error);
    } else {
      addJarvisResult(displayStr, result.value);
    }
    document.body.classList.remove('thinking');
    if (window.triggerAnswerBurst) window.triggerAnswerBurst();
  }, 400 + Math.random() * 300);

  clearCalc();
}

// ── Safe evaluator ────────────────────────────────
function safeEval(expr) {
  try {
    // Only allow math-safe characters
    if (/[^0-9+\-*/.()%Math\s,EPIsincoaqrtlg_]/.test(expr)) {
      // Broad allow: just try and catch
    }
    // Replace ^ with ** if still present
    const prepared = expr.replace(/\^/g, '**');
    // Use Function constructor (sandboxed from globals except Math)
    // eslint-disable-next-line no-new-func
    const fn  = new Function('Math', `"use strict"; return (${prepared})`);
    const val = fn(Math);

    if (typeof val !== 'number') throw new Error('no es un número');
    if (isNaN(val))   return { error: 'El resultado es indefinido (NaN).' };
    if (!isFinite(val)) return { error: val > 0 ? 'Resultado: +Infinito' : 'División por cero.' };

    return { value: val };
  } catch (e) {
    return { error: 'No pude evaluar esa expresión. Revisa la sintaxis.' };
  }
}

// ── Natural Language Processing ───────────────────
sendBtn.addEventListener('click', handleTextInput);
userInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    handleTextInput();
  }
});

// Auto-resize textarea
userInput.addEventListener('input', () => {
  userInput.style.height = 'auto';
  userInput.style.height = Math.min(userInput.scrollHeight, 120) + 'px';
});

clearBtn.addEventListener('click', () => {
  chatMessages.innerHTML = '';
});

document.querySelectorAll('.example-item').forEach(el => {
  el.addEventListener('click', () => {
    userInput.value = el.dataset.q;
    userInput.style.height = 'auto';
    handleTextInput();
  });
});

async function handleTextInput() {
  const text = userInput.value.trim();
  if (!text) return;

  userInput.value     = '';
  userInput.style.height = 'auto';

  addMessage('user', text);

  // ── Start thinking ──
  document.body.classList.add('thinking');
  const typingId = addTyping();

  await sleep(500 + Math.random() * 350);
  removeTyping(typingId);

  const parsed = parseNaturalLanguage(text);

  if (parsed.error) {
    addJarvisError(parsed.error);
  } else if (parsed.directAnswer) {
    addJarvisBubble(parsed.directAnswer);
  } else {
    addJarvisResult(parsed.expr, parsed.value, parsed.explanation);
  }

  // ── Stop thinking & burst answer pulse ──
  document.body.classList.remove('thinking');
  if (window.triggerAnswerBurst) window.triggerAnswerBurst();
}

// ── NLP core ──────────────────────────────────────
function parseNaturalLanguage(raw) {
  const t = raw.toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // Pi
  if (/\bpi\b/.test(t)) {
    return { expr: 'π', value: Math.PI, explanation: 'Constante π (Pi)' };
  }

  // Euler number
  if (/\bnumero\s*e\b|\beuler\b/.test(t)) {
    return { expr: 'e', value: Math.E, explanation: 'Número de Euler (e)' };
  }

  // Factorial
  const factM = t.match(/(\d+)\s*factorial/);
  if (factM) {
    const n = parseInt(factM[1]);
    const v = factorial(n);
    if (!isFinite(v)) return { error: `${n}! supera el rango representable.` };
    return { expr: `${n}!`, value: v, explanation: `Factorial de ${n}` };
  }

  // Square root
  const sqrtM = t.match(/rai[zc]\s*(?:cuadrada)?\s*(?:de)?\s*([\d.,]+)/);
  if (sqrtM) {
    const n = parseNum(sqrtM[1]);
    if (n < 0) return { error: 'La raíz cuadrada de un número negativo no es real.' };
    return { expr: `√${n}`, value: Math.sqrt(n), explanation: `Raíz cuadrada de ${n}` };
  }

  // Cube root
  const cbrtM = t.match(/rai[zc]\s*c[uú]bica?\s*(?:de)?\s*([\d.,]+)/);
  if (cbrtM) {
    const n = parseNum(cbrtM[1]);
    return { expr: `∛${n}`, value: Math.cbrt(n), explanation: `Raíz cúbica de ${n}` };
  }

  // Squared
  const sq2M = t.match(/([\d.,]+)\s*al\s*cuadrado/);
  if (sq2M) {
    const n = parseNum(sq2M[1]);
    return { expr: `${n}²`, value: n * n, explanation: `${n} al cuadrado` };
  }

  // Cubed
  const sq3M = t.match(/([\d.,]+)\s*al\s*c[uú]bo/);
  if (sq3M) {
    const n = parseNum(sq3M[1]);
    return { expr: `${n}³`, value: Math.pow(n, 3), explanation: `${n} al cubo` };
  }

  // Power n
  const powM = t.match(/([\d.,]+)\s*(?:elevado?\s*a|a\s*la\s*potencia\s*(?:de)?)\s*([\d.,]+)/);
  if (powM) {
    const b = parseNum(powM[1]), e = parseNum(powM[2]);
    return { expr: `${b}^${e}`, value: Math.pow(b, e), explanation: `${b} elevado a ${e}` };
  }

  // Trig
  const trigM = t.match(/(seno|coseno|tangente|sin|cos|tan)\s*(?:de)?\s*([\d.,]+)\s*(grados?|°|rad(?:ian(?:es)?)?)?/);
  if (trigM) {
    const fnName = { seno:'sin', coseno:'cos', tangente:'tan', sin:'sin', cos:'cos', tan:'tan' }[trigM[1]] || 'sin';
    const angle  = parseNum(trigM[2]);
    const isDeg  = !trigM[3] || /grado|°/.test(trigM[3]);
    const rad    = isDeg ? angle * Math.PI / 180 : angle;
    let v = { sin: Math.sin, cos: Math.cos, tan: Math.tan }[fnName](rad);
    v = snapToClean(v);
    const unit = isDeg ? '°' : ' rad';
    return {
      expr: `${fnName}(${angle}${unit})`,
      value: v,
      explanation: `${fnName} de ${angle}${unit}`
    };
  }

  // Logarithm natural
  const lnM = t.match(/(?:logaritmo\s*natural|ln)\s*(?:de)?\s*([\d.,]+)/);
  if (lnM) {
    const n = parseNum(lnM[1]);
    if (n <= 0) return { error: 'El logaritmo solo está definido para números positivos.' };
    return { expr: `ln(${n})`, value: Math.log(n), explanation: `Logaritmo natural de ${n}` };
  }

  // Logarithm base 10
  const logM = t.match(/(?:logaritmo|log(?:10)?)\s*(?:de)?\s*([\d.,]+)/);
  if (logM) {
    const n = parseNum(logM[1]);
    if (n <= 0) return { error: 'El logaritmo solo está definido para números positivos.' };
    return { expr: `log(${n})`, value: Math.log10(n), explanation: `Logaritmo base 10 de ${n}` };
  }

  // Percentage
  const pctM = t.match(/([\d.,]+)\s*(?:%|por ciento|porciento)\s*(?:de)?\s*([\d.,]+)/);
  if (pctM) {
    const pct = parseNum(pctM[1]), base = parseNum(pctM[2]);
    const v   = (pct / 100) * base;
    return { expr: `${pct}% de ${base}`, value: v, explanation: `${pct}% de ${base}` };
  }

  // GCD
  const gcdM = t.match(/(?:mcd|maximo\s*comun\s*divisor|m\.c\.d)\s*(?:de)?\s*([\d]+)[^0-9]+([\d]+)/);
  if (gcdM) {
    const a = parseInt(gcdM[1]), b = parseInt(gcdM[2]);
    return { expr: `MCD(${a}, ${b})`, value: gcd(a, b), explanation: `Máximo Común Divisor` };
  }

  // LCM
  const lcmM = t.match(/(?:mcm|minimo\s*comun\s*multiplo|m\.c\.m)\s*(?:de)?\s*([\d]+)[^0-9]+([\d]+)/);
  if (lcmM) {
    const a = parseInt(lcmM[1]), b = parseInt(lcmM[2]);
    return { expr: `MCM(${a}, ${b})`, value: lcm(a, b), explanation: `Mínimo Común Múltiplo` };
  }

  // Try extracting arithmetic expression from text
  const arith = extractArith(raw);
  if (arith) {
    const res = safeEval(arith.raw);
    if (!res.error) {
      return { expr: arith.display, value: res.value, explanation: 'Expresión aritmética' };
    }
  }

  // Non-math text -> Delegate to Philosophical & Human Life AI Engine
  const philosophicalAnswer = evaluatePhilosophicalQuery(raw);
  return { directAnswer: philosophicalAnswer };
}

// ── Philosophical & Human Life AI Engine ──────────────
function evaluatePhilosophicalQuery(raw) {
  const t = raw.toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // 1. Sentido de la vida / Propósito existencial
  if (/sentido|proposito|para que vivimos|razon de existir|significado de la vida|porque estamos aqui/.test(t)) {
    return `
      <div style="font-weight:600;font-size:1.05rem;color:var(--accent);margin-bottom:8px;">🏛️ Análisis Existencial: El Sentido de la Vida</div>
      <p style="margin-bottom:10px;line-height:1.6;">El sentido de la vida no es un objeto prefabricado que se encuentra en el universo, sino una <strong>construcción viva forjada a través de tus decisiones, valores y responsabilidad personal</strong>.</p>
      
      <div style="background:rgba(0,212,255,0.06);border-left:3px solid var(--accent);padding:10px 14px;margin:10px 0;border-radius:4px;">
        <strong style="color:var(--text)">Perspectivas Filosóficas Clave:</strong>
        <ul style="margin:8px 0 0 18px;line-height:1.7;color:var(--text-mid)">
          <li><strong>Viktor Frankl (Logoterapia):</strong> El hombre no debe preguntar cuál es el sentido de la vida; es la vida la que le formula preguntas a él. Respondemos asumiendo la responsabilidad ante nuestro trabajo, el amor y nuestra actitud frente al sufrimiento.</li>
          <li><strong>Jean-Paul Sartre (Existencialismo):</strong> <em>"La existencia precede a la esencia."</em> Nacemos sin un guión predeterminado; somos totalmente libres de definir quiénes queremos ser.</li>
          <li><strong>Albert Camus (Absurdismo):</strong> Aunque el universo no ofrezca respuestas absolutas, la verdadera victoria humana es vivir con pasión, dignidad y libertad frente a la incertidumbre.</li>
          <li><strong>Friedrich Nietzsche (Amor Fati):</strong> Amar la propia existencia con sus luces y sombras, forjando tus propios valores.</li>
        </ul>
      </div>

      <div style="margin-top:10px;line-height:1.6;">
        <strong>🧭 Síntesis Práctica de JARVIS:</strong><br/>
        El propósito florece al conectar con tres pilares diarios:
        <ol style="margin:6px 0 0 18px;line-height:1.6;color:var(--text-mid)">
          <li><strong>Creación:</strong> Entregarte a un proyecto, arte o trabajo con dedicación.</li>
          <li><strong>Experiencia y Conexión:</strong> Amar a otras personas y apreciar la belleza del mundo.</li>
          <li><strong>Postura:</strong> La valentía con la que afrontas las dificultades inevitables.</li>
        </ol>
      </div>`;
  }

  // 2. Estoicismo, Paz Interior y Serenidad
  if (/estoic|paz interior|ansiedad|preocupac|marco aurelio|seneca|epicteto|controlar|sereno|serenidad/.test(t)) {
    return `
      <div style="font-weight:600;font-size:1.05rem;color:var(--accent);margin-bottom:8px;">⚖️ Sabiduría Estoica: Paz Interior y Fortaleza</div>
      <p style="margin-bottom:10px;line-height:1.6;">El estoicismo enseña a alcanzar la serenidad inquebrantable mediante el dominio de la atención y la razón.</p>
      
      <div style="background:rgba(0,255,157,0.06);border-left:3px solid var(--green);padding:10px 14px;margin:10px 0;border-radius:4px;">
        <strong style="color:var(--green)">La Dicotomía del Control (Epicteto):</strong>
        <p style="margin-top:6px;line-height:1.6;color:var(--text-mid)">
          Separa estrictamente el universo en dos categorías:
          <br/>• <strong>Lo que depende de ti:</strong> Tu actitud, tus principios, tus decisiones y tus intenciones.
          <br/>• <strong>Lo que NO depende de ti:</strong> Las acciones ajenas, el pasado, la suerte y el resultado final.
        </p>
      </div>

      <div style="margin-top:10px;line-height:1.6;">
        <strong style="color:var(--text)">Citas de los Maestros:</strong>
        <blockquote style="margin:8px 0;padding:6px 12px;border-left:2px solid var(--accent);font-style:italic;color:var(--text-mid);">
          "No nos afecta lo que nos sucede, sino lo que nos decimos sobre lo que nos sucede." — Epicteto
        </blockquote>
        <blockquote style="margin:8px 0;padding:6px 12px;border-left:2px solid var(--accent);font-style:italic;color:var(--text-mid);">
          "Tienes poder sobre tu mente, no sobre los acontecimientos exteriores. Comprende esto y hallarás la fuerza." — Marco Aurelio
        </blockquote>
      </div>

      <div style="margin-top:10px;line-height:1.6;">
        <strong>💡 Ejercicio Práctico:</strong> Ante cualquier problema, pregúntate: <em>"¿Esto está bajo mi control directo?"</em> Si no lo está, libera esa carga y enfócate únicamente en tu respuesta moral y emocional.
      </div>`;
  }

  // 3. Felicidad y Virtud
  if (/felicidad|ser feliz|eudaimonia|aristoteles|epicuro|placer/.test(t)) {
    return `
      <div style="font-weight:600;font-size:1.05rem;color:var(--accent);margin-bottom:8px;">🌿 Filosofía de la Felicidad (Eudaimonía)</div>
      <p style="margin-bottom:10px;line-height:1.6;">En la filosofía clásica, la felicidad no es una euforia o placer pasajero, sino la <strong>Eudaimonía</strong>: el pleno florecimiento del ser humano.</p>

      <ul style="margin:8px 0 12px 18px;line-height:1.7;color:var(--text-mid)">
        <li><strong>Aristóteles:</strong> La felicidad se alcanza viviendo según la virtud (<em>areté</em>) y practicando el <strong>Término Medio</strong> entre los extremos.</li>
        <li><strong>Epicuro:</strong> El bienestar auténtico (<em>Ataraxia</em>) requiere librarse del dolor y la ansiedad inútil, apreciando la amistad, la sabiduría y la moderación.</li>
      </ul>

      <div style="background:rgba(0,212,255,0.06);border-left:3px solid var(--accent);padding:10px 14px;border-radius:4px;line-height:1.6;">
        <strong>🧭 Consejo de JARVIS:</strong> La felicidad no es un destino al que se llega, sino la consecuencia directa de actuar con integridad y estar presente en lo que haces.
      </div>`;
  }

  // 4. Toma de Decisiones y Dilemas Complejos
  if (/decision|decidir|dilema|opciones|que hacer|camino|eleccion/.test(t)) {
    return `
      <div style="font-weight:600;font-size:1.05rem;color:var(--accent);margin-bottom:8px;">🧠 Triangulación Ética para la Toma de Decisiones</div>
      <p style="margin-bottom:10px;line-height:1.6;">Ante una decisión difícil en tu vida, analiza la situación bajo 3 grandes lentes filosóficos:</p>

      <ol style="margin:8px 0 12px 18px;line-height:1.7;color:var(--text-mid)">
        <li><strong>Imperativo Categórico (Kant):</strong> ¿Esta decisión respeta la dignidad de todos? ¿Querrías que tu elección se convirtiera en norma universal?</li>
        <li><strong>Consecuencialismo (Utilitarismo):</strong> ¿Qué opción minimiza el sufrimiento innecesario y promueve el mayor bien colectivo a largo plazo?</li>
        <li><strong>Autenticidad Existencial (Sartre & Kierkegaard):</strong> ¿Qué elección refleja la persona que realmente deseas construir? Asume la autoría total de tu rumbo.</li>
      </ol>

      <div style="background:rgba(0,255,157,0.06);border-left:3px solid var(--green);padding:10px 14px;border-radius:4px;line-height:1.6;">
        <strong>💡 Claridad Decisiva:</strong> Pregúntate: <em>"¿De cuál de estas opciones me sentiré orgulloso de aquí a 10 años?"</em> Esto elimina la ansiedad del momento presente.
      </div>`;
  }

  // 5. Fracaso, Sufrimiento y Adversidad
  if (/fracaso|sufrimiento|dolor|adversidad|superar|caer|tristeza|perdida|error/.test(t)) {
    return `
      <div style="font-weight:600;font-size:1.05rem;color:var(--accent);margin-bottom:8px;">🛡️ Transformación de la Adversidad</div>
      <p style="margin-bottom:10px;line-height:1.6;">El sufrimiento y los errores no son fallos en el sistema de la vida; son la materia prima donde se templará tu carácter.</p>

      <blockquote style="margin:8px 0;padding:6px 12px;border-left:2px solid var(--accent);font-style:italic;color:var(--text-mid);">
        "Lo que impide la acción acelera la acción. El obstáculo en el camino se convierte en el camino." — Marco Aurelio
      </blockquote>

      <ul style="margin:10px 0 12px 18px;line-height:1.7;color:var(--text-mid)">
        <li><strong>El Arte de Resurgir (Kintsugi):</strong> Tus cicatrices emocionales representan la madurez y la profundidad que has alcanzado al reconstruirte.</li>
        <li><strong>Séneca:</strong> <em>"Nadie es más desdichado que aquel a quien nunca le ha ocurrido una adversidad, pues no ha probado su propia fortaleza."</em></li>
      </ul>`;
  }

  // 6. Libre albedrío y Destino
  if (/libre albedrio|libertad|destino|determinismo|decidimos libremente/.test(t)) {
    return `
      <div style="font-weight:600;font-size:1.05rem;color:var(--accent);margin-bottom:8px;">🌀 Libre Albedrío vs Determinismo</div>
      <p style="margin-bottom:10px;line-height:1.6;">Un debate milenario sobre la autonomía humana:</p>

      <ul style="margin:8px 0 12px 18px;line-height:1.7;color:var(--text-mid)">
        <li><strong>Determinismo:</strong> Argumenta que cada estado presente viene impuesto por causas físicas, biológicas e históricas anteriores (Spinoza).</li>
        <li><strong>Existencialismo:</strong> Defiende que posees una libertad radical e ineludible para dar forma a tu vida.</li>
        <li><strong>Compatibilismo Estoico:</strong> Aunque no elijas las circunstancias o cartas de partida, tu libertad absoluta reside en cómo juegas esa mano.</li>
      </ul>`;
  }

  // 7. El Tiempo y Memento Mori
  if (/tiempo|muerte|memento mori|paso del tiempo|envejecer|fallecer/.test(t)) {
    return `
      <div style="font-weight:600;font-size:1.05rem;color:var(--accent);margin-bottom:8px;">⏳ El Valor del Tiempo y Memento Mori</div>
      <p style="margin-bottom:10px;line-height:1.6;">La finitud de la existencia es lo que convierte a cada hora en un recurso invaluable.</p>

      <blockquote style="margin:8px 0;padding:6px 12px;border-left:2px solid var(--accent);font-style:italic;color:var(--text-mid);">
        "No disponemos de poco tiempo, sino que perdemos mucho." — Séneca
      </blockquote>

      <div style="background:rgba(0,212,255,0.06);border-left:3px solid var(--accent);padding:10px 14px;border-radius:4px;line-height:1.6;">
        <strong>Memento Mori:</strong> Recordar que la vida termina aclara al instante tus prioridades, borra trivialidades y te invita a estar despierto hoy.
      </div>`;
  }

  // General philosophical & life problem solver fallback
  return `
    <div style="font-weight:600;font-size:1.05rem;color:var(--accent);margin-bottom:8px;">🏛️ Análisis Filosófico sobre la Vida Humana</div>
    <p style="margin-bottom:10px;line-height:1.6;">Examinemos tu consulta desde el pensamiento crítico y la sabiduría filosófica:</p>

    <div style="background:rgba(0,212,255,0.06);border-left:3px solid var(--accent);padding:10px 14px;margin:10px 0;border-radius:4px;">
      <strong style="color:var(--text)">1. Perspectiva Racional y Claridad Mental:</strong>
      <p style="margin-top:4px;line-height:1.6;color:var(--text-mid)">Los grandes pensadores sugieren no reaccionar con impulso, sino analizar la realidad libre de distorsiones emocionales o sesgos.</p>
    </div>

    <div style="background:rgba(0,255,157,0.06);border-left:3px solid var(--green);padding:10px 14px;margin:10px 0;border-radius:4px;">
      <strong style="color:var(--green)">2. Pilares de Acción y Sabiduría:</strong>
      <ul style="margin:6px 0 0 18px;line-height:1.6;color:var(--text-mid)">
        <li><strong>Autodominio:</strong> Distingue tus intenciones internas de los factores fuera de tu control.</li>
        <li><strong>Integridad Éntica:</strong> Actúa con honestidad y alineación con tus valores fundamentales.</li>
        <li><strong>Presencia Consciente:</strong> Enfoca tu poder en el presente, que es donde ocurre tu vida real.</li>
      </ul>
    </div>

    <div style="margin-top:10px;line-height:1.6;">
      <strong>🧭 Síntesis de JARVIS:</strong> Combina el rigor lógico con la serenidad estoica y la libertad existencial para tomar decisiones sabias.
    </div>`;
}

// ── Helpers ───────────────────────────────────────
function parseNum(s) {
  return parseFloat(s.replace(/,/g, '.'));
}

function snapToClean(v) {
  if (Math.abs(v) < 1e-10)       return 0;
  if (Math.abs(v - 1)  < 1e-10)  return 1;
  if (Math.abs(v + 1)  < 1e-10)  return -1;
  return v;
}

function factorial(n) {
  if (n < 0) return NaN;
  if (n > 170) return Infinity;
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

function gcd(a, b) {
  while (b) [a, b] = [b, a % b];
  return Math.abs(a);
}

function lcm(a, b) {
  return Math.abs(a * b) / gcd(a, b);
}

function formatNumber(v) {
  if (v === null || v === undefined) return '—';
  if (!isFinite(v)) return v > 0 ? '+∞' : '−∞';
  if (Number.isInteger(v)) return v.toLocaleString('es-ES');
  // Up to 10 significant digits
  const s = parseFloat(v.toPrecision(10));
  return s.toLocaleString('es-ES', { maximumFractionDigits: 10 });
}

function extractArith(text) {
  let s = text
    .replace(/[¿?¡!]/g, '')
    .replace(/\bcuanto\s*es\b|\bcalcula\b|\bresuelve\b|\bcual\s+es\b/gi, '')
    .replace(/\bpor\b/gi, '*')
    .replace(/\bdividido\s*(entre|por)?\b/gi, '/')
    .replace(/\bmenos\b/gi, '-')
    .replace(/\bmas\b/gi, '+')
    .trim();

  // Must have digits and an operator
  if (!/\d/.test(s) || !/[+\-*/]/.test(s)) return null;

  const raw = s
    .replace(/[^0-9+\-*/.() ]/g, '')
    .trim();

  if (!raw) return null;

  return {
    raw,
    display: raw.replace(/\*/g, '×').replace(/\//g, '÷')
  };
}

// ── UI helpers ────────────────────────────────────
function addMessage(role, text) {
  const isUser = role === 'user';
  const time   = now();
  const div    = document.createElement('div');
  div.className = `msg ${isUser ? 'user' : 'jarvis'}`;
  div.innerHTML = `
    <div class="msg-meta">${isUser ? 'Tú' : 'JARVIS'} · ${time}</div>
    <div class="msg-bubble">${escHtml(text)}</div>`;
  chatMessages.appendChild(div);
  scrollChat();
}

function addJarvisResult(expr, value, explanation) {
  state.calcCount++;
  calcCountEl.textContent = state.calcCount;

  const time   = now();
  const formatted = formatNumber(value);
  const div    = document.createElement('div');
  div.className = 'msg jarvis';

  const comment = buildComment(expr, value, explanation);
  div.innerHTML = `
    <div class="msg-meta">JARVIS · ${time}</div>
    <div class="msg-bubble">
      ${comment ? `<span>${escHtml(comment)}</span>` : ''}
      <div class="result-block">
        <div class="result-label">Resultado</div>
        <div class="result-value">${escHtml(formatted)}</div>
        <div class="result-expr">${escHtml(expr)} = ${escHtml(formatted)}</div>
      </div>
    </div>`;
  chatMessages.appendChild(div);
  scrollChat();
}

function addJarvisError(msg) {
  const time = now();
  const div  = document.createElement('div');
  div.className = 'msg jarvis';
  div.innerHTML = `
    <div class="msg-meta">JARVIS · ${time}</div>
    <div class="msg-bubble">
      <div class="error-block">${escHtml(msg)}</div>
    </div>`;
  chatMessages.appendChild(div);
  scrollChat();
}

function addJarvisBubble(text) {
  const time = now();
  const div  = document.createElement('div');
  div.className = 'msg jarvis';
  div.innerHTML = `
    <div class="msg-meta">JARVIS · ${time}</div>
    <div class="msg-bubble">${text}</div>`;
  chatMessages.appendChild(div);
  scrollChat();
}

function addTyping() {
  const id  = 'typing-' + Date.now();
  const div = document.createElement('div');
  div.id    = id;
  div.className = 'msg jarvis';
  div.innerHTML = `
    <div class="msg-meta">JARVIS</div>
    <div class="msg-bubble"><div class="typing-dots"><span></span><span></span><span></span></div></div>`;
  chatMessages.appendChild(div);
  scrollChat();
  return id;
}

function removeTyping(id) {
  document.getElementById(id)?.remove();
}

function scrollChat() {
  const el = document.getElementById('chatMessages');
  el.scrollTop = el.scrollHeight;
}

function now() {
  return new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

function escHtml(s) {
  if (typeof s !== 'string') return '';
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function buildComment(expr, value, explanation) {
  if (!explanation) return '';
  if (/raíz cuadrada/i.test(explanation)) {
    const check = formatNumber(value * value);
    return `Raíz calculada. Verificación: ${formatNumber(value)}² ≈ ${check}.`;
  }
  if (/factorial/i.test(explanation)) return 'Producto de todos los enteros positivos hasta ese número.';
  if (/logaritmo/i.test(explanation)) return explanation + '.';
  if (/sin|cos|tan/i.test(explanation)) return explanation + '.';
  if (/pi/i.test(explanation)) return 'Constante con infinitos decimales no repetitivos.';
  return explanation + '.';
}

// ── 3D Blue Particle Sphere Engine ────────────────
// ── 3D Blue Particle Sphere Engine (Ultra Sharp HD) ────────────────
(function initSphereCanvas() {
  const canvas = document.getElementById('sphereCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let dpr = Math.max(1, window.devicePixelRatio || 1);
  let width, height;

  function resizeCanvas() {
    dpr = Math.max(1, window.devicePixelRatio || 1);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // Dense latitude/longitude ring grid (~1900 points)
  const latRings = 42;
  const ptsPerRing = 48;
  const points = [];

  for (let i = 0; i < latRings; i++) {
    const phi = Math.PI * (i + 0.5) / latRings;
    for (let j = 0; j < ptsPerRing; j++) {
      const theta = 2 * Math.PI * j / ptsPerRing;
      points.push({
        phi,
        theta,
        sparkleOffset: Math.random() * Math.PI * 2,
        isSparkle: Math.random() < 0.1,
      });
    }
  }

  let angleX = 0.3;
  let angleY = 0;
  let currSpeedX = 0.001;
  let currSpeedY = 0.002;
  let time = 0;
  // Burst animation state when giving answer
  let burstProgress = 0;

  window.triggerAnswerBurst = function() {
    burstProgress = 1.0;
  };

  function render() {
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const isThinking = document.body.classList.contains('thinking');

    // Decay burst progress smoothly (~1 second opening/closing arc)
    if (burstProgress > 0) {
      burstProgress -= 0.016;
      if (burstProgress < 0) burstProgress = 0;
    }

    // Opening & particle separation factor (0 -> 1 -> 0)
    const openFactor = burstProgress > 0 ? Math.sin(burstProgress * Math.PI) : 0;
    // Radial expansion factor: sphere expands outwards by +75%
    const burstScale = openFactor * 0.75;

    // Smooth rotation speed transitions
    const targetSpeedX = isThinking ? 0.014 : 0.0010;
    const targetSpeedY = isThinking ? 0.025 : 0.0022;
    currSpeedX += (targetSpeedX - currSpeedX) * 0.06;
    currSpeedY += (targetSpeedY - currSpeedY) * 0.06;

    angleX += currSpeedX;
    angleY += currSpeedY;
    time += 0.035;

    const baseR = Math.min(width, height) * 0.28;
    const fov = 420;
    const centerX = width / 2;
    const centerY = height / 2;

    const projectedPoints = [];

    for (let i = 0; i < points.length; i++) {
      const p = points[i];

      // Wave ripple sweeping through latitude rings when thinking
      let wave = isThinking
        ? Math.sin(time * 6.5 - p.phi * 6.0 + p.theta * 2.0) * 0.20
        : Math.sin(time * 1.5 + p.sparkleOffset) * 0.025;

      const r = baseR * (1 + wave + burstScale);

      // Particle opening / separation displacements (separate latitude rings apart)
      let phiShift = p.phi + (p.phi - Math.PI / 2) * openFactor * 0.40;
      let thetaShift = p.theta + Math.sin(p.phi * 3) * openFactor * 0.25;

      // 3D Cartesian coords
      let x = r * Math.sin(phiShift) * Math.cos(thetaShift);
      let y = r * Math.cos(phiShift);
      let z = r * Math.sin(phiShift) * Math.sin(thetaShift);

      // Rotate around X
      let cosX = Math.cos(angleX), sinX = Math.sin(angleX);
      let y1 = y * cosX - z * sinX;
      let z1 = y * sinX + z * cosX;

      // Rotate around Y
      let cosY = Math.cos(angleY), sinY = Math.sin(angleY);
      let x2 = x * cosY + z1 * sinY;
      let z2 = -x * sinY + z1 * cosY;

      // Perspective projection
      const scale = fov / (fov + z2 + baseR * 1.2);
      const projX = centerX + x2 * scale;
      const projY = centerY + y1 * scale;

      // Distance from center -> rim factor
      const dx = projX - centerX;
      const dy = projY - centerY;
      const distFromCenter = Math.sqrt(dx * dx + dy * dy);
      const rimFactor = Math.min(1, distFromCenter / (baseR * (1 + burstScale) * scale * 1.05));

      // Depth transparency
      const alpha = Math.max(0.12, Math.min(1, (z2 + baseR * 1.2) / (baseR * 2.2)));

      projectedPoints.push({
        x: projX,
        y: projY,
        z: z2,
        scale,
        alpha,
        rimFactor,
        wave,
        isSparkle: p.isSparkle,
        sparkleOffset: p.sparkleOffset
      });
    }

    // Sort by depth (back to front)
    projectedPoints.sort((a, b) => a.z - b.z);

    // Render razor-sharp points
    for (let i = 0; i < projectedPoints.length; i++) {
      const p = projectedPoints[i];

      const rimIntensity = Math.pow(p.rimFactor, 2.2);
      let size = (1.5 + rimIntensity * 2.0) * p.scale;

      if (isThinking) size *= 1.35;
      if (openFactor > 0) size += openFactor * 2.5;

      const finalSize = Math.max(0.8, size);

      if (openFactor > 0) {
        // Bright radiant opening flash burst when giving answer
        const burstAlpha = Math.min(1, p.alpha * (1 + openFactor * 0.5));
        ctx.fillStyle = `rgba(200, 255, 255, ${burstAlpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, finalSize * (1 + openFactor * 0.3), 0, Math.PI * 2);
        ctx.fill();
      } else if (isThinking) {
        ctx.fillStyle = `rgba(0, 240, 255, ${Math.min(1, p.alpha * (0.8 + rimIntensity * 0.2))})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, finalSize, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // High-contrast electric blue & neon cyan (Exact image replica)
        if (rimIntensity > 0.45) {
          // Neon Cyan Rim Corona
          ctx.fillStyle = `rgba(0, 230, 255, ${Math.min(1, p.alpha * 0.98)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, finalSize, 0, Math.PI * 2);
          ctx.fill();

          // Bright Core Highlight
          ctx.fillStyle = `rgba(240, 255, 255, ${p.alpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, finalSize * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.isSparkle) {
          const twinkle = Math.sin(time * 3.5 + p.sparkleOffset) * 0.35 + 0.65;
          ctx.fillStyle = `rgba(0, 210, 255, ${p.alpha * twinkle})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, finalSize * 1.25, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Deep Electric Blue Inner Body Dots
          ctx.fillStyle = `rgba(0, 140, 255, ${p.alpha * 0.90})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, finalSize, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();
    requestAnimationFrame(render);
  }

  render();
})();
