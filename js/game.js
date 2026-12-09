/**
 * Keystone Kapers - PWA version
 * Timer fixed with high-precision recursive setTimeout
 */

(function () {
  "use strict";

  // ===== CONSTANTS & DATA FROM ORIGINAL =====
  const NUM_CELLS = 12;
  const COLS = 3;

  // Orthogonal-ish connections (caselle)
  const CASELLE = [
    [1, 3, -1, -1],
    [0, 2, 4, -1],
    [1, 5, -1, -1],
    [0, 4, 6, -1],
    [1, 3, 5, 7],
    [2, 4, 8, -1],
    [3, 7, -1, -1],
    [4, 6, 8, 10],
    [5, 7, 11, -1],
    [6, 10, -1, -1],
    [7, 9, 11, -1],
    [8, 10, -1, -1]
  ];

  // Diagonal-inclusive connections
  const DIAGONALE = [
    [1, 3, 4, -1, -1, -1, -1, -1],
    [0, 2, 3, 4, 5, -1, -1, -1],
    [1, 4, 5, -1, -1, -1, -1, -1],
    [0, 1, 4, 6, 7, -1, -1, -1],
    [0, 1, 2, 3, 5, 6, 7, 8],
    [1, 2, 4, 7, 8, -1, -1, -1],
    [3, 4, 7, 9, 10, -1, -1, -1],
    [3, 4, 5, 6, 8, 9, 10, 11],
    [4, 5, 7, 10, 11, -1, -1, -1],
    [6, 7, 10, -1, -1, -1, -1, -1],
    [6, 7, 8, 9, 11, -1, -1, -1],
    [7, 8, 10, -1, -1, -1, -1, -1]
  ];

  // Floor backgrounds per cell (from original BackgroundIDs)
  const FLOORS = [
    "pavimento_0.png",
    "pavimento_1.png",
    "pavimento_2.png",
    "pavimento_scalasx.png",
    "pavimento.png",
    "pavimento_carrello.png",
    "pavimento_bloccointero.png",
    "pavimento_bloccoparzialedx.png",
    "pavimento_scaladx.png",
    "pavimento_scalasx.png",
    "pavimento.png",
    "pavimento.png"
  ];

  const IMG = {
    cop: "cop.png",
    thief: "thief.png",
    preso: "preso.png",
    level1: "level1.png",
    level2: "level2.png",
    level3: "level3.png",
    level4: "level4.png",
    elmetto: "elmetto.png",
    elmetto_empty: "elmetto_empty.png",
    start: "start.png",
    catched: "catched.png",
    gameover: "gameover.png"
  };

  const SOUNDS = {
    avvio: "avviogioco.ogg",
    fase: "fase_passata.ogg",
    vita: "vitapersa.ogg",
    catch: "catchedharry.ogg",
    gameover: "gameover.ogg"
  };

  // Game modes (from original)
  const MODE_ONE = 3;   // adjacent
  const MODE_TWO = 4;   // diagonal
  const MODE_THREE = 5; // random

  // ===== STATE =====
  let state = {
    giocoAvviato: false,
    semaforoTimer: false,   // true = touch disabled
    vite: 3,
    fase: 4,                // starts at 4 like original
    livello: 0,             // progress inside current phase
    maxCaselle: 12,
    modalitaGioco: MODE_ONE,
    posizione: 11,          // Harry / current focus
    posPrev: 11,
    positionCop: 9,
    chiPosiziono: 1,        // 0=cop, 1=thief, 6=preso
    storePath: new Array(20).fill(0),
    indice: 0,
    timerId: null
  };

  // DOM refs
  let gridEl, cells = [], livesEls, phaseNumEl, msgOverlay, msgImages, msgText;

  // ===== HIGH-PRECISION TIMER (the fix) =====
  // Uses performance.now() + recursive setTimeout with drift correction
  // so the 500 ms steps stay accurate on every device.

  function clearGameTimer() {
    if (state.timerId) {
      clearTimeout(state.timerId);
      state.timerId = null;
    }
  }

  // ===== AUDIO =====
  const audioCache = {};
  function playSound(key) {
    try {
      if (!audioCache[key]) {
        audioCache[key] = new Audio("assets/sounds/" + SOUNDS[key]);
      }
      const a = audioCache[key].cloneNode();
      a.volume = 0.8;
      a.play().catch(() => {});
    } catch (e) {}
  }

  // ===== UI HELPERS =====
  function showSplash() {
    document.getElementById("splash").classList.remove("hidden");
    document.getElementById("game").classList.add("hidden");
  }

  function showGame() {
    document.getElementById("splash").classList.add("hidden");
    document.getElementById("game").classList.remove("hidden");
  }

  function updateLives() {
    livesEls.forEach((img, i) => {
      if (i < state.vite) {
        img.src = "assets/images/" + IMG.elmetto;
        img.classList.remove("empty");
      } else {
        img.src = "assets/images/" + IMG.elmetto_empty;
        img.classList.add("empty");
      }
    });
  }

  function updatePhaseInfo() {
    phaseNumEl.textContent = state.fase - 3; // show nicer phase number
  }

  function showMessage(images, text, durationMs, soundKey) {
    return new Promise(resolve => {
      msgImages.innerHTML = "";
      images.forEach(src => {
        const img = document.createElement("img");
        img.src = "assets/images/" + src;
        msgImages.appendChild(img);
      });
      msgText.textContent = text;
      msgOverlay.classList.remove("hidden");

      if (soundKey) playSound(soundKey);

      setTimeout(() => {
        msgOverlay.classList.add("hidden");
        resolve();
      }, durationMs);
    });
  }

  // ===== RENDER =====
  function renderGrid() {
    cells.forEach((cell, pos) => {
      cell.innerHTML = "";
      cell.className = "cell" + (state.giocoAvviato ? " game-started" : "");

      if (state.giocoAvviato) {
        // floor background
        const floor = document.createElement("img");
        floor.className = "floor";
        floor.src = "assets/images/" + FLOORS[pos];
        floor.alt = "";
        cell.appendChild(floor);

        // character only on current posizione
        if (pos === state.posizione) {
          const ch = document.createElement("img");
          ch.className = "character";
          if (state.chiPosiziono === 0) ch.src = "assets/images/" + IMG.cop;
          else if (state.chiPosiziono === 1) ch.src = "assets/images/" + IMG.thief;
          else ch.src = "assets/images/" + IMG.preso;
          cell.appendChild(ch);
        }
      } else {
        // menu screen
        if (pos === state.positionCop) {
          const ch = document.createElement("img");
          ch.className = "character";
          ch.src = "assets/images/" + IMG.cop;
          cell.appendChild(ch);
        }
        if (pos === state.posizione) {
          const ch = document.createElement("img");
          ch.className = "character";
          ch.src = "assets/images/" + IMG.thief;
          cell.appendChild(ch);
        }
        // level buttons
        if (pos === 3) {
          const ch = document.createElement("img");
          ch.className = "character";
          ch.src = "assets/images/" + IMG.level1;
          cell.appendChild(ch);
        }
        if (pos === 4) {
          const ch = document.createElement("img");
          ch.className = "character";
          ch.src = "assets/images/" + IMG.level2;
          cell.appendChild(ch);
        }
        if (pos === 5) {
          const ch = document.createElement("img");
          ch.className = "character";
          ch.src = "assets/images/" + IMG.level3;
          cell.appendChild(ch);
        }
        if (pos === 7) {
          const ch = document.createElement("img");
          ch.className = "character";
          ch.src = "assets/images/" + IMG.level4;
          cell.appendChild(ch);
        }
      }
    });
  }

  // ===== PATH GENERATION =====
  function generatePath() {
    let pos = state.posizione;
    let prev = state.posPrev;
    state.storePath[0] = pos;

    for (let i = 1; i < state.fase; i++) {
      let next = -1;
      let attempts = 0;

      if (state.modalitaGioco === MODE_ONE) {
        do {
          const rnd = Math.floor(Math.random() * 4);
          next = CASELLE[pos][rnd];
          attempts++;
        } while ((next === -1 || next === prev) && attempts < 30);
      } else if (state.modalitaGioco === MODE_TWO) {
        do {
          const rnd = Math.floor(Math.random() * 8);
          next = DIAGONALE[pos][rnd];
          attempts++;
        } while ((next === -1 || next === prev) && attempts < 40);
      } else { // MODE_THREE - random any cell
        do {
          next = Math.floor(Math.random() * NUM_CELLS);
          attempts++;
        } while ((next === state.storePath[i - 1] || next === prev) && attempts < 40);
      }

      if (next === -1 || next === undefined) next = pos; // fallback
      prev = pos;
      pos = next;
      state.storePath[i] = pos;
    }
  }

  // ===== CORE: ANIMATE PATH (FIXED TIMER) =====
  function azionaTimer(ripeti) {
    clearGameTimer();
    state.semaforoTimer = true;

    if (!ripeti) {
      generatePath();
    }

    // Original starts with indice=1 and shows storePath[1] on first tick
    state.indice = 1;
    state.chiPosiziono = 1; // thief
    state.posizione = state.storePath[0];
    renderGrid();

    // We need to show positions 1 .. fase-1 (fase-1 steps)
    // Original timer duration was (fase+1)*500 with 500ms ticks → roughly fase ticks
    const totalTicks = state.fase;
    const interval = 500;
    let currentTick = 0;

    function doTick() {
      currentTick++;

      if (currentTick < totalTicks) {
        // still animating Harry
        if (state.indice < state.fase) {
          state.posizione = state.storePath[state.indice];
          state.indice++;
          renderGrid();
        }
        // schedule next with drift correction
        const elapsed = performance.now() - startTime;
        const expected = currentTick * interval;
        const delay = Math.max(0, interval - (elapsed - expected));
        state.timerId = setTimeout(doTick, delay);
      } else {
        // finished – same as original onFinish
        state.chiPosiziono = 0; // now show the cop
        state.posizione = state.storePath[0];
        state.indice = 0;
        state.semaforoTimer = false;
        renderGrid();
        state.timerId = null;
      }
    }

    const startTime = performance.now();
    state.timerId = setTimeout(doTick, interval);
  }

  // ===== PLAYER INPUT =====
  function onCellClick(pos) {
    if (state.semaforoTimer) return;

    if (!state.giocoAvviato) {
      // menu: choose difficulty
      if (pos === 3 || pos === 4 || pos === 5 || pos === 7) {
        state.storePath[0] = state.posizione; // 11
        state.giocoAvviato = true;

        if (pos === 7) {
          // random mode 3-5
          do {
            state.modalitaGioco = Math.floor(Math.random() * 6);
          } while (state.modalitaGioco < 3);
          state.maxCaselle = 20;
        } else {
          state.modalitaGioco = pos;
          state.maxCaselle = 12;
        }

        state.chiPosiziono = 1;
        renderGrid();
        startGameSequence();
      }
      return;
    }

    // game in progress – check if correct next cell
    if (controllaPercorso(pos)) {
      state.chiPosiziono = 0; // show cop
      state.posizione = pos;
      renderGrid();

      state.livello++;

      if (state.livello === state.maxCaselle - 1) {
        // WIN
        state.chiPosiziono = 6; // preso
        renderGrid();
        handleWin();
      } else if (state.livello === state.fase - 1) {
        // phase complete
        state.livello = 0;
        state.storePath[0] = state.storePath[state.fase - 1];
        state.fase++;
        state.semaforoTimer = true;
        playSound("fase");
        updatePhaseInfo();

        setTimeout(() => {
          state.chiPosiziono = 1;
          azionaTimer(false); // new path for new phase
        }, 1000);
      }
    } else {
      // wrong cell – lose life (unless clicking current cop pos)
      if (pos !== state.posizione) {
        state.vite--;
        state.livello = 0;
        updateLives();
        handleLifeLost();
      }
    }
  }

  function controllaPercorso(pos) {
    // original: if (pos == store_path[indice+1]) { indice++; return true; }
    const expected = state.storePath[state.indice + 1];
    if (pos === expected) {
      state.indice++;
      return true;
    }
    return false;
  }

  // ===== GAME FLOW =====
  async function startGameSequence() {
    state.semaforoTimer = true;
    await showMessage(
      [IMG.start],
      "Follow Harry and catch him.",
      2200,
      "avvio"
    );
    await showMessage(
      [IMG.elmetto, IMG.elmetto, IMG.elmetto],
      "Three lives left",
      1800,
      null
    );
    state.chiPosiziono = 1;
    azionaTimer(false);
  }

  async function handleLifeLost() {
    state.semaforoTimer = true;
    clearGameTimer();

    let imgs, txt;
    if (state.vite === 2) {
      imgs = [IMG.elmetto, IMG.elmetto, IMG.elmetto_empty];
      txt = "Two lives left.";
    } else if (state.vite === 1) {
      imgs = [IMG.elmetto, IMG.elmetto_empty, IMG.elmetto_empty];
      txt = "One life left.";
    } else {
      // game over – unica immagine unificata sopra la griglia
      await showMessage(
        [IMG.gameover],
        "You didn't catch Harry.\nTry again.",
        4500,
        "gameover"
      );
      resetToMenu();
      return;
    }

    await showMessage(imgs, txt, 3500, "vita");
    // replay same path (ripeti = true)
    state.chiPosiziono = 1;
    azionaTimer(true);
  }

  async function handleWin() {
    state.semaforoTimer = true;
    clearGameTimer();
    await showMessage(
      [IMG.catched],
      "Congratulation! You catched him!",
      4500,
      "catch"
    );
    resetToMenu();
  }

  function resetToMenu() {
    clearGameTimer();
    state.giocoAvviato = false;
    state.vite = 3;
    state.semaforoTimer = false;
    state.indice = 0;
    state.posPrev = 11;
    state.posizione = 11;
    state.positionCop = 9;
    state.fase = 4;
    state.livello = 0;
    state.chiPosiziono = 1;
    updateLives();
    updatePhaseInfo();
    renderGrid();
  }

  // ===== INIT =====
  function buildGrid() {
    gridEl = document.getElementById("grid");
    gridEl.innerHTML = "";
    cells = [];

    for (let i = 0; i < NUM_CELLS; i++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.dataset.pos = i;
      cell.addEventListener("click", () => onCellClick(i));
      // also support touchend for slightly better mobile feel
      cell.addEventListener("touchend", (e) => {
        e.preventDefault();
        onCellClick(i);
      }, { passive: false });
      gridEl.appendChild(cell);
      cells.push(cell);
    }
  }

  function init() {
    livesEls = Array.from(document.querySelectorAll("#lives .life"));
    phaseNumEl = document.getElementById("phase-num");
    msgOverlay = document.getElementById("message-overlay");
    msgImages = document.getElementById("message-images");
    msgText = document.getElementById("message-text");

    buildGrid();
    updateLives();
    updatePhaseInfo();

    // splash for ~2.5s then go to menu
    setTimeout(() => {
      showGame();
      renderGrid();
    }, 2500);
  }

  // Service Worker registration (solo se servito via http/https – su file:// non serve)
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }

  // start
  document.addEventListener("DOMContentLoaded", init);
})();
