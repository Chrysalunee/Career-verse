// Original Career-Verse background music, synthesized locally with Web Audio.
// No external audio files, copyrighted recordings, or network requests are used.
export function initGameMusic() {
  if (document.getElementById('cv-music-widget')) return;

  const style = document.createElement('style');
  style.textContent = `
    #cv-music-widget{position:fixed;right:18px;bottom:18px;z-index:10020;display:flex;align-items:center;gap:10px;padding:9px 12px;border:1px solid #ffffff30;border-radius:16px;background:#203743ed;color:#fff;box-shadow:0 8px 28px #10202b38;font:600 12px/1.2 system-ui,sans-serif;backdrop-filter:blur(12px)}
    #cv-music-widget button{border:0;border-radius:999px;padding:9px 12px;background:#e9b24a;color:#263943;font:800 12px system-ui,sans-serif;cursor:pointer}
    #cv-music-widget button:focus-visible,#cv-music-widget input:focus-visible{outline:2px solid #fff;outline-offset:3px}
    #cv-music-widget label{display:flex;align-items:center;gap:7px;white-space:nowrap}
    #cv-music-widget input{width:76px;accent-color:#e9b24a;cursor:pointer}
    #cv-music-status{min-width:66px;color:#e7edf0}
    @media(max-width:520px){#cv-music-widget{right:10px;bottom:10px;gap:7px;padding:8px}#cv-music-widget input{width:58px}#cv-music-status{display:none}}
  `;
  document.head.appendChild(style);

  const widget = document.createElement('div');
  widget.id = 'cv-music-widget';
  widget.innerHTML = `
    <button type="button" id="cv-music-toggle" aria-pressed="false">♫ Putar musik</button>
    <span id="cv-music-status" aria-live="polite">Musik mati</span>
    <label for="cv-music-volume" title="Atur volume musik">Vol
      <input id="cv-music-volume" type="range" min="0" max="0.35" step="0.01" value="0.12">
    </label>
  `;
  document.body.appendChild(widget);

  const toggle = widget.querySelector('#cv-music-toggle');
  const status = widget.querySelector('#cv-music-status');
  const volume = widget.querySelector('#cv-music-volume');
  let context = null;
  let source = null;
  let master = null;

  function makeOriginalLoop(ctx) {
    const sampleRate = ctx.sampleRate;
    const duration = 16;
    const frames = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, frames, sampleRate);
    const data = buffer.getChannelData(0);
    const beat = 60 / 96;
    const chords = [
      [261.63, 329.63, 392.00, 493.88], // Cmaj7
      [220.00, 261.63, 329.63, 392.00], // Am7
      [174.61, 220.00, 261.63, 329.63], // Fmaj7
      [196.00, 246.94, 293.66, 392.00]  // G6
    ];
    const melody = [0,2,1,3,2,1,0,2, 1,3,2,0,2,1,3,2];
    const addTone = (frequency, start, length, amplitude, softness = 1) => {
      const first = Math.max(0, Math.floor(start * sampleRate));
      const last = Math.min(frames, Math.floor((start + length) * sampleRate));
      for (let i = first; i < last; i++) {
        const t = (i - first) / sampleRate;
        const attack = Math.min(1, t / 0.045);
        const release = Math.min(1, (length - t) / 0.16);
        const envelope = Math.max(0, Math.min(attack, release));
        const wave = Math.sin(2 * Math.PI * frequency * t)
          + 0.22 * Math.sin(2 * Math.PI * frequency * 2 * t)
          + 0.06 * Math.sin(2 * Math.PI * frequency * 3 * t);
        data[i] += wave * amplitude * envelope * softness;
      }
    };

    // Warm sustained chord bed, gentle bass, and a soft repeating bell-like motif.
    for (let bar = 0; bar < 4; bar++) {
      const chord = chords[bar];
      const barStart = bar * 4 * beat;
      chord.forEach((hz, index) => addTone(hz, barStart, 4 * beat, 0.022, index === 0 ? 1 : 0.7));
      addTone(chord[0] / 2, barStart, 2 * beat, 0.075);
      addTone(chord[0] / 2, barStart + 2 * beat, 2 * beat, 0.06);
      for (let step = 0; step < 4; step++) {
        const note = chord[melody[bar * 4 + step] % chord.length] * 2;
        addTone(note, barStart + step * beat, beat * 0.72, 0.032);
      }
    }

    // Smooth loop edges to avoid a click when playback repeats.
    const fade = Math.floor(sampleRate * 0.08);
    for (let i = 0; i < fade; i++) {
      const gain = i / fade;
      data[i] *= gain;
      data[frames - 1 - i] *= gain;
    }
    let peak = 0;
    for (let i = 0; i < frames; i++) peak = Math.max(peak, Math.abs(data[i]));
    if (peak > 0.8) {
      const scale = 0.8 / peak;
      for (let i = 0; i < frames; i++) data[i] *= scale;
    }
    return buffer;
  }

  async function startMusic() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      status.textContent = 'Audio tidak didukung';
      return;
    }
    try {
      if (!context) {
        context = new AudioContextClass();
        master = context.createGain();
        master.gain.value = Number(volume.value);
        master.connect(context.destination);
        source = context.createBufferSource();
        source.buffer = makeOriginalLoop(context);
        source.loop = true;
        source.connect(master);
      }
      await context.resume();
      if (context.state !== 'running') throw new Error('Audio belum diizinkan browser');
      if (source && !sourceStarted) {
        source.start();
        sourceStarted = true;
      }
      master.gain.setTargetAtTime(Number(volume.value), context.currentTime, 0.08);
      toggle.textContent = '♫ Matikan musik';
      toggle.setAttribute('aria-pressed', 'true');
      status.textContent = 'Musik diputar';
    } catch (error) {
      status.textContent = 'Klik untuk mencoba lagi';
      console.warn('Career-Verse music could not start:', error);
    }
  }
  let sourceStarted = false;

  function stopMusic() {
    if (context && master) master.gain.setTargetAtTime(0, context.currentTime, 0.08);
    if (context) context.suspend().catch(() => {});
    toggle.textContent = '♫ Putar musik';
    toggle.setAttribute('aria-pressed', 'false');
    status.textContent = 'Musik mati';
  }

  toggle.addEventListener('click', () => {
    if (context?.state === 'running') stopMusic();
    else startMusic();
  });
  volume.addEventListener('input', () => {
    if (master && context) master.gain.setTargetAtTime(Number(volume.value), context.currentTime, 0.04);
  });
  window.addEventListener('pagehide', () => {
    if (context) context.close().catch(() => {});
  }, { once: true });
}
