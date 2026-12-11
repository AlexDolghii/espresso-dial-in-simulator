'use strict';

/* ---------- Simulation model (pure functions, no DOM) ---------- */

// All tuning constants live here. The default recipe is tuned to give
// roughly a 27 s shot at about 20% extraction.
const CONFIG = {
  defaults: { grind: 10, dose: 18, yield: 36, temp: 93 },
  preinfusion: 5,          // seconds before coffee starts to flow
  baseFlow: 36 / 22,       // g/s at the default recipe
  grindFlowPower: 1.6,     // how strongly grind changes flow
  doseFlowPower: 1.2,      // how strongly dose changes flow
  baseExtraction: 20,      // % at the default recipe
  contactPower: 0.25,
  grindExtractionPower: 0.1,
  ratioPower: 0.2,
  tempPerDegree: 0.012,
  sourBelow: 18,
  bitterAbove: 22,
  chokedAfter: 60,         // seconds
  speed: 3,                // animation speed multiplier
};

function simulate(recipe) {
  const d = CONFIG.defaults;
  const flow = CONFIG.baseFlow
    * Math.pow(recipe.grind / d.grind, CONFIG.grindFlowPower)
    * Math.pow(d.dose / recipe.dose, CONFIG.doseFlowPower);
  const contact = recipe.yield / flow;
  const time = CONFIG.preinfusion + contact;
  const ratio = recipe.yield / recipe.dose;
  const extraction = Math.min(30, CONFIG.baseExtraction
    * Math.pow(contact / (d.yield / CONFIG.baseFlow), CONFIG.contactPower)
    * Math.pow(d.grind / recipe.grind, CONFIG.grindExtractionPower)
    * Math.pow(ratio / (d.yield / d.dose), CONFIG.ratioPower)
    * (1 + (recipe.temp - d.temp) * CONFIG.tempPerDegree));

  let verdict = 'balanced';
  if (time > CONFIG.chokedAfter) verdict = 'choked';
  else if (extraction < CONFIG.sourBelow) verdict = 'sour';
  else if (extraction > CONFIG.bitterAbove) verdict = 'bitter';

  const choked = verdict === 'choked';
  return {
    flow, ratio, extraction, verdict,
    time: choked ? CONFIG.chokedAfter : time,
    poured: choked ? flow * (CONFIG.chokedAfter - CONFIG.preinfusion) : recipe.yield,
  };
}

function suggest(recipe, r) {
  const secs = Math.round(r.time);
  if (r.verdict === 'balanced') {
    return `Nice shot: ${secs} s and in the sweet spot. Try changing one thing to see how it moves.`;
  }
  if (r.verdict === 'choked') {
    return `The shot choked: only ${Math.round(r.poured)} g came through in ${CONFIG.chokedAfter} s. Grind coarser by 3 steps and try again.`;
  }
  if (r.verdict === 'sour') {
    const steps = r.extraction < 16 ? 3 : r.extraction < 17 ? 2 : 1;
    if (recipe.grind - steps < 1) {
      return `Shot ran fast at ${secs} s and you are already at the finest grind. Raise the dose by 1 g and try again.`;
    }
    return `Shot ran fast at ${secs} s, so it will taste sour. Grind finer by ${steps} step${steps > 1 ? 's' : ''} and try again.`;
  }
  const steps = r.extraction > 24 ? 3 : r.extraction > 23 ? 2 : 1;
  if (recipe.grind + steps > 20) {
    return `Shot ran slow at ${secs} s and you are already at the coarsest grind. Lower the dose by 1 g and try again.`;
  }
  return `Shot ran slow at ${secs} s, so it will taste bitter. Grind coarser by ${steps} step${steps > 1 ? 's' : ''} and try again.`;
}

const VERDICT_LABEL = {
  balanced: 'Balanced',
  sour: 'Sour (under-extracted)',
  bitter: 'Bitter (over-extracted)',
  choked: 'Choked',
};

if (typeof module !== 'undefined') module.exports = { CONFIG, simulate, suggest };

/* ---------- UI ---------- */

if (typeof document !== 'undefined') {
  const $ = (id) => document.getElementById(id);
  const inputs = { grind: $('grind'), dose: $('dose'), yield: $('yield'), temp: $('temp') };
  const HISTORY_KEY = 'espresso-sim-history';
  const CUP_BOTTOM = 260, CUP_HEIGHT = 56, CUP_CAPACITY = 60, SPOUT_Y = 118;
  const TERMS = {
    grind: 'Grind size is how fine the coffee is ground. Finer coffee slows the water down and extracts more.',
    dose: 'Dose is the weight of dry ground coffee you put in the basket.',
    yield: 'Yield is the weight of liquid espresso in the cup. Yield divided by dose is your brew ratio.',
  };
  let running = false;

  const readRecipe = () => ({
    grind: +inputs.grind.value, dose: +inputs.dose.value,
    yield: +inputs.yield.value, temp: +inputs.temp.value,
  });

  function updateOutputs() {
    const r = readRecipe();
    $('grindOut').textContent = r.grind;
    $('doseOut').textContent = `${r.dose.toFixed(1)} g`;
    $('yieldOut').textContent = `${r.yield} g · ratio 1:${(r.yield / r.dose).toFixed(1)}`;
    $('tempOut').textContent = `${r.temp} °C`;
  }

  function mix(a, b, t) {
    const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  }

  // Draw the machine for a given simulated time.
  function draw(simT, r, done) {
    const poured = Math.min(r.poured, Math.max(0, simT - CONFIG.preinfusion) * r.flow);
    const progress = r.poured ? poured / r.poured : 0;
    const surface = CUP_BOTTOM - Math.min(1, poured / CUP_CAPACITY) * CUP_HEIGHT;
    const flowing = !done && simT > CONFIG.preinfusion;
    const width = Math.max(1.5, Math.min(9, r.flow * 2.4));
    const stream = $('stream');

    $('timer').textContent = `${simT.toFixed(1)} s`;
    stream.setAttribute('x', 160 - width / 2);
    stream.setAttribute('width', width);
    stream.setAttribute('height', flowing ? surface - SPOUT_Y : 0);
    // Dark at the start, blonde towards the end; pale throughout for fast shots.
    stream.style.fill = mix([59, 31, 15], [214, 164, 96], Math.min(1, progress * 0.8 + Math.max(0, r.flow - 2) * 0.3));
    // Slow shots drip instead of streaming.
    stream.style.opacity = r.flow < 0.9 && Math.floor(simT * 3) % 2 ? 0 : 1;

    $('liquid').setAttribute('y', surface);
    $('liquid').setAttribute('height', CUP_BOTTOM - surface);
    const crema = poured > 0 ? Math.min(7, 2 + poured / 8) : 0;
    $('crema').setAttribute('y', surface);
    $('crema').setAttribute('height', crema);
    $('crema').style.fill = mix([150, 92, 40], [226, 186, 124], progress);
  }

  function showResult(recipe, r) {
    const box = $('result');
    box.hidden = false;
    box.dataset.verdict = r.verdict;
    $('verdict').textContent = VERDICT_LABEL[r.verdict];
    $('rTime').textContent = r.verdict === 'choked' ? `${CONFIG.chokedAfter}+ s` : `${r.time.toFixed(0)} s`;
    $('rRatio').textContent = `1:${(r.poured / recipe.dose).toFixed(1)}`;
    $('rExt').textContent = `${r.extraction.toFixed(1)} %`;
    // Map 14–26% extraction onto the dial so 18–22% is the middle third.
    const pos = Math.max(0, Math.min(100, ((r.extraction - 14) / 12) * 100));
    $('dialMarker').style.left = `${pos}%`;
    $('suggestion').textContent = suggest(recipe, r);
  }

  function loadHistory() {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch (e) { return []; }
  }

  function renderHistory(list) {
    const ol = $('historyList');
    ol.textContent = '';
    list.forEach((h) => {
      const li = document.createElement('li');
      li.textContent = `Grind ${h.grind} · ${h.dose} g in, ${h.out} g out · ${h.time} s · ${VERDICT_LABEL[h.verdict]}`;
      ol.appendChild(li);
    });
    $('historyEmpty').hidden = list.length > 0;
    $('clearHistory').hidden = list.length === 0;
  }

  function saveShot(recipe, r) {
    const list = loadHistory();
    list.unshift({
      grind: recipe.grind, dose: recipe.dose, out: Math.round(r.poured),
      time: Math.round(r.time), verdict: r.verdict,
    });
    list.length = Math.min(list.length, 10);
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list)); } catch (e) { /* storage unavailable */ }
    renderHistory(list);
  }

  function finish(recipe, r) {
    draw(r.time, r, true);
    showResult(recipe, r);
    saveShot(recipe, r);
    running = false;
    $('pull').disabled = false;
    $('pull').textContent = 'Pull Shot';
  }

  function pullShot() {
    if (running) return;
    const recipe = readRecipe();
    const r = simulate(recipe);
    running = true;
    $('pull').disabled = true;
    $('pull').textContent = 'Pulling…';
    $('result').hidden = true;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish(recipe, r);
      return;
    }
    const speed = $('realtime').checked ? 1 : CONFIG.speed;
    const start = performance.now();
    const frame = (now) => {
      const simT = ((now - start) / 1000) * speed;
      if (simT >= r.time) { finish(recipe, r); return; }
      draw(simT, r, false);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  Object.values(inputs).forEach((el) => el.addEventListener('input', updateOutputs));
  $('pull').addEventListener('click', pullShot);
  $('reset').addEventListener('click', () => {
    Object.keys(inputs).forEach((k) => { inputs[k].value = CONFIG.defaults[k]; });
    updateOutputs();
  });
  $('clearHistory').addEventListener('click', () => {
    try { localStorage.removeItem(HISTORY_KEY); } catch (e) { /* storage unavailable */ }
    renderHistory([]);
  });
  document.querySelectorAll('.term').forEach((btn) => btn.addEventListener('click', () => {
    const help = $('termHelp');
    const text = TERMS[btn.dataset.term];
    const same = !help.hidden && help.textContent === text;
    help.hidden = same;
    help.textContent = same ? '' : text;
  }));

  updateOutputs();
  renderHistory(loadHistory());
}
