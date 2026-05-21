'use strict';

/* ============ Quizzes: multiple choice ============ */
function resetQuiz(q) {
  document.querySelectorAll(`.choice[data-q="${q}"]`).forEach(c => {
    c.classList.remove('locked', 'correct', 'incorrect');
  });
  const fb = document.getElementById('fb-' + q);
  if (fb) fb.classList.remove('show');
  const reset = document.querySelector(`.quiz-reset[data-q="${q}"]`);
  if (reset) reset.style.display = 'none';
  const reveal = document.querySelector(`.quiz-reveal[data-q="${q}"]`);
  if (reveal) reveal.style.display = '';
}

function revealQuiz(q) {
  document.querySelectorAll(`.choice[data-q="${q}"]`).forEach(c => {
    c.classList.add('locked');
    c.classList.remove('incorrect');
    if (c.dataset.correct === 'true') c.classList.add('correct');
  });
  const fb = document.getElementById('fb-' + q);
  if (fb) fb.classList.add('show');
  ensureQuizControls(q);
  const reset = document.querySelector(`.quiz-reset[data-q="${q}"]`);
  if (reset) reset.style.display = 'inline-block';
  const reveal = document.querySelector(`.quiz-reveal[data-q="${q}"]`);
  if (reveal) reveal.style.display = 'none';
}

function ensureQuizControls(q) {
  const sample = document.querySelector(`.choice[data-q="${q}"]`);
  if (!sample) return;
  const quiz = sample.closest('.quiz');
  if (!quiz) return;

  let bar = quiz.querySelector(`.quiz-bar[data-q="${q}"]`);
  if (!bar) {
    bar = document.createElement('div');
    bar.className = 'quiz-bar';
    bar.dataset.q = q;
    bar.style.cssText = 'display:flex;gap:12px;margin-top:14px;flex-wrap:wrap;';
    quiz.appendChild(bar);

    const reveal = document.createElement('button');
    reveal.className = 'quiz-reveal btn ghost';
    reveal.dataset.q = q;
    reveal.innerHTML = '✓ Reveal answer';
    reveal.addEventListener('click', () => revealQuiz(q));
    bar.appendChild(reveal);

    const reset = document.createElement('button');
    reset.className = 'quiz-reset btn ghost';
    reset.dataset.q = q;
    reset.innerHTML = '↻ Try again';
    reset.style.display = 'none';
    reset.addEventListener('click', () => resetQuiz(q));
    bar.appendChild(reset);
  }
}

// Inject controls on every quiz at load time
const _seenQs = new Set();
document.querySelectorAll('.choice').forEach(c => {
  if (c.dataset.q && !_seenQs.has(c.dataset.q)) {
    _seenQs.add(c.dataset.q);
    ensureQuizControls(c.dataset.q);
  }
});

document.querySelectorAll('.choice').forEach(btn => {
  btn.addEventListener('click', () => {
    const q = btn.dataset.q;
    if (btn.classList.contains('locked')) return;
    const correct = btn.dataset.correct === 'true';
    const all = document.querySelectorAll(`.choice[data-q="${q}"]`);
    all.forEach(c => {
      c.classList.add('locked');
      if (c === btn) c.classList.add(correct ? 'correct' : 'incorrect');
      else if (c.dataset.correct === 'true' && !correct) c.classList.add('correct');
    });
    const fb = document.getElementById('fb-' + q);
    if (fb) fb.classList.add('show');

    ensureQuizControls(q);
    const reset = document.querySelector(`.quiz-reset[data-q="${q}"]`);
    if (reset) reset.style.display = 'inline-block';
    const reveal = document.querySelector(`.quiz-reveal[data-q="${q}"]`);
    if (reveal) reveal.style.display = 'none';
  });
});

/* ============ Reveal toggles ============ */
document.querySelectorAll('[data-reveal]').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = document.getElementById(btn.dataset.reveal);
    if (target) target.classList.toggle('open');
    btn.textContent = target.classList.contains('open') ? 'Hide' : btn.dataset.label || 'Reveal';
  });
});

/* ============ Slide 8: attention-matrix-size slider ============ */
(function(){
  const slider = document.getElementById('mem-slider');
  if (!slider) return;
  const nLab  = document.getElementById('mem-N');
  const sLab  = document.getElementById('mem-size');
  const fill  = document.getElementById('mem-fill');
  const msg   = document.getElementById('mem-msg');
  const ratioLab = document.getElementById('mem-ratio');

  function fmtBytes(n) {
    if (n < 1024) return n.toFixed(0) + ' B';
    if (n < 1024*1024) return (n/1024).toFixed(1) + ' KB';
    if (n < 1024*1024*1024) return (n/(1024*1024)).toFixed(1) + ' MB';
    return (n/(1024*1024*1024)).toFixed(2) + ' GB';
  }

  function update() {
    const exp = parseInt(slider.value);
    const N = Math.pow(2, exp);
    const bytes = N * N * 4;
    const sramBytes = 192 * 1024;
    if (nLab) nLab.textContent = 'N = ' + (N >= 1024 ? (N/1024) + 'K' : N);
    if (sLab) sLab.textContent = fmtBytes(bytes);
    const pct = Math.min(100, Math.log2(Math.max(2, bytes / 1024)) / Math.log2(2*1024*1024) * 100);
    if (fill) fill.style.width = pct + '%';
    const ratio = bytes / sramBytes;
    if (ratioLab) ratioLab.textContent = ratio < 1
      ? (1/ratio).toFixed(1) + '× smaller than SRAM'
      : (ratio < 1000 ? ratio.toFixed(0) + '× larger' : (ratio/1000).toFixed(0) + 'K× larger') + ' than SRAM';
    if (msg) {
      if (ratio < 1)       msg.innerHTML = `Fits in one SM's SRAM. <strong>This regime is tiny — real models don't sit here.</strong>`;
      else if (ratio < 100) msg.innerHTML = `<strong>${ratio.toFixed(0)}× too large</strong> for one SM's SRAM. Must live in HBM.`;
      else                 msg.innerHTML = `<strong>${(ratio/1000).toFixed(0)}K× too large.</strong> Multiply by heads × layers × batch — and that's the OOM you keep hitting.`;
    }
  }
  slider.addEventListener('input', update);
  update();
})();

/* ============ Slide 17: online-softmax step-through ============ */
(function(){
  const next = document.getElementById('osm-next');
  if (!next) return;
  const reset = document.getElementById('osm-reset');
  const mEl = document.getElementById('osm-m');
  const lEl = document.getElementById('osm-l');
  const oEl = document.getElementById('osm-o');
  const tile1 = document.querySelector('.osm-tile[data-block="1"]');
  const tile2 = document.querySelector('.osm-tile[data-block="2"]');
  const narr = document.getElementById('osm-narrative');

  const states = [
    { m: '−∞', l: '0', O: '0', desc: 'Initial state. We have not seen any tile yet. The running statistics m (max), ℓ (denominator), and O (un-normalized weighted sum) are at their identity values.', changed: [] },
    { m: '3', l: '1.135', O: '2.135',
      desc: '<strong style="color:var(--cyan)">Tile 1 processed.</strong> Values [1, 3] arrived. New max = 3. ℓ = exp(1−3) + exp(3−3) = 0.135 + 1 = 1.135. O = 0.135·1 + 1·2 = 2.135. So far so good — but we are committed to a reference point that may shift.',
      changed: ['m','l','O'] },
    { m: '5', l: '1.203', O: '4.439',
      desc: '<strong style="color:var(--warn)">Tile 2 contains 5, larger than the old max of 3.</strong> Rescale factor exp(3−5) = 0.135 is applied to ℓ and O, shifting them to the new reference. Then add the new tile\'s contribution. ℓ = 0.135·1.135 + exp(2−5) + exp(5−5) = 1.203. O = 0.135·2.135 + 0.050·3 + 1·4 = 4.439.',
      changed: ['m','l','O'] },
    { m: '5', l: '1.203', O: '3.688',
      desc: '<strong style="color:var(--good)">Normalized.</strong> Divide O by ℓ: 4.439 / 1.203 = <strong style="color:var(--cyan)">3.688</strong>. This matches what the textbook softmax over [1,3,2,5] with v=[1,2,3,4] would have produced in one shot. Same answer — far less memory motion.',
      changed: ['O'] }
  ];

  let step = 0;
  function flash(name) {
    const el = name === 'm' ? mEl : (name === 'l' ? lEl : oEl);
    if (!el) return;
    const parent = el.closest('.osm-stat');
    if (!parent) return;
    parent.classList.add('changed');
    setTimeout(() => parent.classList.remove('changed'), 600);
  }
  function render() {
    const s = states[step];
    mEl.textContent = s.m; lEl.textContent = s.l; oEl.textContent = s.O;
    if (tile1) tile1.classList.toggle('processed', step >= 1);
    if (tile2) tile2.classList.toggle('processed', step >= 2);
    if (narr) {
      narr.innerHTML = s.desc;
      narr.classList.toggle('empty', step === 0);
    }
    s.changed.forEach(flash);
    if (step === 0) next.textContent = '→ Process tile 1';
    else if (step === 1) next.textContent = '→ Process tile 2 (max grows)';
    else if (step === 2) next.textContent = '→ Normalize';
    else { next.textContent = 'Done'; next.disabled = true; }
  }
  next.addEventListener('click', () => { if (step < states.length - 1) { step++; render(); } });
  reset.addEventListener('click', () => { step = 0; next.disabled = false; render(); });
  render();
})();

/* ============ Slide 19: pseudocode hover info ============ */
(function(){
  const info = document.getElementById('pc-info');
  if (!info) return;
  const els = document.querySelectorAll('.pseudocode .hl');
  els.forEach(el => {
    const show = () => {
      els.forEach(x => x.classList.remove('active'));
      el.classList.add('active');
      info.textContent = el.dataset.info;
      info.classList.add('active');
    };
    el.addEventListener('mouseenter', show);
    el.addEventListener('focus', show);
    el.addEventListener('click', show);
    el.setAttribute('tabindex', '0');
  });
})();

/* ============ Slide 20: HBM ratio slider ============ */
(function(){
  const nS = document.getElementById('fa-N');
  if (!nS) return;
  const mS = document.getElementById('fa-M');
  const nLab = document.getElementById('fa-N-v');
  const mLab = document.getElementById('fa-M-v');
  const ratioEl = document.getElementById('fa-ratio');
  const bar = document.getElementById('fa-bar');
  const msg = document.getElementById('fa-msg');

  function update() {
    const N = Math.pow(2, parseInt(nS.value));
    const Mkb = parseInt(mS.value);
    const M = Mkb * 1024 / 4;
    const d = 64;
    const std = 3 * N * N + 4 * N * d;
    const flash = (N * N * d * d) / M + 2 * N * d;
    const ratio = std / flash;
    nLab.textContent = N >= 1024 ? (N/1024) + 'K' : N;
    mLab.textContent = Mkb;
    ratioEl.textContent = ratio.toFixed(1) + '×';
    bar.style.width = Math.min(100, ratio * 4) + '%';
    if (ratio < 1.5)      msg.innerHTML = `Only <strong>${ratio.toFixed(1)}×</strong> fewer accesses. Short sequences or tiny SRAM rob the algorithm of its advantage.`;
    else if (ratio < 8)   msg.innerHTML = `About <strong>${ratio.toFixed(1)}× fewer</strong> HBM accesses. This is where most production transformers live.`;
    else                  msg.innerHTML = `<strong>${ratio.toFixed(0)}× fewer</strong> HBM accesses — long sequences with reasonable SRAM. The proven lower bound is reached.`;
  }
  nS.addEventListener('input', update);
  mS.addEventListener('input', update);
  update();
})();

/* ============ Slide 22: drag-to-reorder ============ */
(function(){
  const list = document.getElementById('dnd-list');
  if (!list) return;
  const expected = ['TILING', 'ONLINE', 'RECOMP', 'FUSION'];
  let src = null;
  list.querySelectorAll('.dnd-item').forEach(it => {
    it.addEventListener('dragstart', e => {
      src = it;
      it.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });
    it.addEventListener('dragend', () => {
      it.classList.remove('dragging');
      list.querySelectorAll('.dnd-item').forEach(x => x.classList.remove('drag-over'));
      updateRanks();
    });
    it.addEventListener('dragover', e => {
      e.preventDefault();
      if (it !== src) it.classList.add('drag-over');
    });
    it.addEventListener('dragleave', () => it.classList.remove('drag-over'));
    it.addEventListener('drop', e => {
      e.preventDefault();
      it.classList.remove('drag-over');
      if (!src || src === it) return;
      const items = Array.from(list.children);
      const si = items.indexOf(src);
      const di = items.indexOf(it);
      if (si < di) list.insertBefore(src, it.nextSibling);
      else list.insertBefore(src, it);
    });
  });

  function updateRanks() {
    Array.from(list.children).forEach((el, i) => {
      const r = el.querySelector('.rank');
      if (r) r.textContent = (i + 1).toString().padStart(2, '0');
    });
  }
  updateRanks();

  document.getElementById('dnd-check').addEventListener('click', () => {
    const cur = Array.from(list.children).map(el => el.dataset.id);
    let matches = 0;
    Array.from(list.children).forEach((el, i) => {
      el.classList.remove('correct-pos', 'incorrect-pos');
      if (cur[i] === expected[i]) { el.classList.add('correct-pos'); matches++; }
      else el.classList.add('incorrect-pos');
    });
    const fb = document.getElementById('dnd-feedback');
    if (matches === expected.length) {
      fb.style.color = 'var(--good)';
      fb.innerHTML = '<strong>Perfect ordering.</strong> Tiling unlocks SRAM. Online softmax unlocks <em style="color:var(--cyan);font-style:normal">attention</em> tiling specifically. Recomputation extends the savings to backward. Fusion follows naturally once everything is on-chip.';
    } else {
      fb.style.color = 'var(--warn)';
      fb.innerHTML = `<strong>${matches}/4 in correct place.</strong> The expected order: <span class="cyan">tiling → online softmax → recomputation → kernel fusion</span>.`;
    }
  });
  document.getElementById('dnd-reset').addEventListener('click', () => {
    const order = ['TILING','FUSION','ONLINE','RECOMP'];  // start scrambled
    order.forEach(id => {
      const el = list.querySelector(`[data-id="${id}"]`);
      el.classList.remove('correct-pos', 'incorrect-pos');
      list.appendChild(el);
    });
    document.getElementById('dnd-feedback').innerHTML = '';
    updateRanks();
  });
})();

/* ============ NEW interactive: animated tile flow (slide 19a) ============ */
(function(){
  const play = document.getElementById('tf-play');
  if (!play) return;
  const reset = document.getElementById('tf-reset');
  const hbm = document.getElementById('tf-hbm');
  const sram = document.getElementById('tf-sram');
  const counter = document.getElementById('tf-counter');
  const phaseLab = document.getElementById('tf-phase');
  const hbmReads = document.getElementById('tf-reads');
  const cells = (n) => Array.from({length: n}, (_, i) => i);
  const SIZE = 4; // 4x4 grid of K,V tiles vs Q tiles
  let timer = null;
  let i = 0, j = 0;

  function build(grid, cls) {
    grid.innerHTML = '';
    for (let k = 0; k < SIZE * SIZE; k++) {
      const c = document.createElement('div');
      c.className = 'cell';
      c.dataset.idx = k;
      grid.appendChild(c);
    }
  }
  build(hbm);
  build(sram);

  function clearActive(g) { g.querySelectorAll('.cell').forEach(c => c.classList.remove('active')); }
  function markDone(g, idx) {
    const c = g.querySelector(`[data-idx="${idx}"]`); if (c) c.classList.add('done');
  }
  function activate(g, idx) { clearActive(g); const c = g.querySelector(`[data-idx="${idx}"]`); if (c) c.classList.add('active'); }

  function step() {
    const idx = i * SIZE + j;
    activate(hbm, idx);
    activate(sram, idx);
    if (phaseLab) phaseLab.textContent = `Q_${i+1} × K_${j+1} V_${j+1}`;
    if (counter) counter.textContent = (idx + 1) + ' / ' + (SIZE*SIZE);
    if (hbmReads) hbmReads.textContent = '2·' + (idx+1) + 'Nd';
    setTimeout(() => {
      markDone(hbm, idx);
      markDone(sram, idx);
    }, 400);

    j++;
    if (j >= SIZE) { j = 0; i++; }
    if (i >= SIZE) {
      clearTimeout(timer);
      timer = null;
      play.textContent = '✓ Done';
      play.disabled = true;
      if (phaseLab) phaseLab.textContent = 'Complete — Q, K, V tiles each read ONCE';
      return;
    }
    timer = setTimeout(step, 700);
  }

  play.addEventListener('click', () => {
    if (timer) return;
    play.textContent = 'Streaming…';
    step();
  });
  reset.addEventListener('click', () => {
    clearTimeout(timer); timer = null;
    i = 0; j = 0;
    build(hbm); build(sram);
    if (phaseLab) phaseLab.textContent = 'Ready';
    if (counter) counter.textContent = '0 / ' + (SIZE*SIZE);
    if (hbmReads) hbmReads.textContent = '0';
    play.textContent = '▶ Stream tiles';
    play.disabled = false;
  });
})();

/* ============ NEW: roofline-style FLOP vs BW visual (slide 4a) ============ */
(function(){
  const knob = document.getElementById('rl-knob');
  if (!knob) return;
  const valLab = document.getElementById('rl-val');
  const compLab = document.getElementById('rl-comp');
  const bwLab = document.getElementById('rl-bw');
  const verdict = document.getElementById('rl-verdict');
  const compBar = document.getElementById('rl-comp-bar');
  const bwBar = document.getElementById('rl-bw-bar');

  // A100 specs:
  const FLOPS = 312e12;        // tensor TF/s (fp16)
  const HBM_BW = 1.5e12;       // bytes/s
  // For an op with arithmetic intensity AI (FLOPs / byte):
  //   compute time ∝ 1/FLOPS
  //   memory time  ∝ 1/(HBM_BW * AI)
  // bound by max(compute, memory)

  function update() {
    const ai = parseFloat(knob.value); // FLOPs per byte
    const compTime = 1 / FLOPS;          // seconds per FLOP
    const memTime  = 1 / (HBM_BW * ai);  // seconds per FLOP (for AI=1)
    // ratio: how memory-bound (memTime / compTime). >1 means memory-bound.
    const r = memTime / compTime;
    valLab.textContent = ai.toFixed(1);
    // bars on a log-ish scale relative to each other
    const total = compTime + memTime;
    const compW = Math.max(4, (compTime / total) * 100);
    const memW  = Math.max(4, (memTime / total) * 100);
    if (compBar) compBar.style.width = compW + '%';
    if (bwBar)   bwBar.style.width   = memW  + '%';
    if (compLab) compLab.textContent = compW.toFixed(0) + '%';
    if (bwLab)   bwLab.textContent   = memW.toFixed(0)  + '%';

    if (r > 5) verdict.innerHTML = `<strong style="color:var(--warn)">Severely memory-bound.</strong> The arithmetic units sit ~${r.toFixed(0)}× idle while data crawls in. <span class="cyan">This is standard attention.</span>`;
    else if (r > 1) verdict.innerHTML = `<strong style="color:var(--warn)">Memory-bound.</strong> Memory time is ${r.toFixed(1)}× compute time. Algorithm leaves ~${((r-1)/r*100).toFixed(0)}% of peak FLOPs on the floor.`;
    else if (r > 0.5) verdict.innerHTML = `<strong style="color:var(--cyan)">Roughly balanced.</strong> Compute and memory finish in similar time.`;
    else verdict.innerHTML = `<strong style="color:var(--good)">Compute-bound.</strong> The arithmetic units are saturated — this is the regime GPUs were designed for.`;
  }
  knob.addEventListener('input', update);
  update();
})();
