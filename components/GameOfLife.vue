<template>
  <div class="fixed inset-0 -z-10 overflow-hidden pointer-events-none" aria-hidden="true">
    <canvas ref="canvas" class="w-full h-full gol-canvas" />
    <div class="gol-readability-scrim absolute inset-0" />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";

type ArrayWithThreeElements<T> = [T, T, T];

const canvas = ref<HTMLCanvasElement | null>(null);
let ctx: CanvasRenderingContext2D | null = null;
let tickTimer: number | null = null;
let initTimer: number | null = null;
let startTimer: number | null = null;
let resizeTimer: number | null = null;
let grid = new Uint8Array(1);
let nextGrid = new Uint8Array(1);
let rowHasAlive = new Uint8Array(1);
// Logical CSS cell size is 8px; rendering at 4px per cell with pixelated scaling
// preserves crisp 2px CSS cell gaps while cutting canvas rasterization work by 4x.
const cssCellSize = 8;
const renderCellSize = 4;
const stepIntervalMs = 110;
let width = 0;
let height = 0;
let gliderInterval: number | null = null;
let reducedMotion = false;
let motionQuery: MediaQueryList | null = null;

// Pre-computed step-1158 state of the glider + diehard Methuselah reaction (180x113).
const INITIAL_LIVE_CELLS: readonly (readonly [number, number])[] = [
  [37, 14], [37, 15], [45, 15], [37, 16], [44, 16], [46, 16], [44, 17], [46, 17], [45, 18],
  [31, 19], [32, 19], [31, 20], [32, 20], [21, 27], [22, 27], [21, 28], [22, 28], [86, 32],
  [85, 33], [87, 33], [34, 34], [85, 34], [87, 34], [33, 35], [35, 35], [57, 35], [58, 35],
  [86, 35], [34, 36], [35, 36], [57, 36], [58, 36], [69, 37], [81, 37], [82, 37], [90, 37],
  [91, 37], [41, 38], [68, 38], [70, 38], [80, 38], [83, 38], [89, 38], [92, 38], [41, 39],
  [68, 39], [70, 39], [81, 39], [82, 39], [90, 39], [91, 39], [41, 40], [69, 40], [86, 41],
  [85, 42], [87, 42], [85, 43], [87, 43], [66, 44], [86, 44], [66, 45], [75, 45], [76, 45],
  [66, 46], [75, 46], [76, 46], [38, 49], [39, 49], [53, 49], [54, 49], [23, 50], [24, 50],
  [38, 50], [39, 50], [52, 50], [55, 50], [22, 51], [25, 51], [53, 51], [55, 51], [60, 51],
  [61, 51], [23, 52], [24, 52], [54, 52], [60, 52], [61, 52], [19, 53], [18, 54], [20, 54],
  [57, 54], [58, 54], [19, 55], [57, 55], [58, 55], [46, 56], [47, 56], [46, 57], [47, 57],
  [175, 57], [174, 58], [176, 58], [174, 59], [176, 59], [175, 60], [7, 62], [8, 62], [9, 62],
  [174, 62], [31, 63], [174, 63], [11, 64], [31, 64], [174, 64], [11, 65], [31, 65], [11, 66],
  [48, 67], [49, 67], [50, 67], [7, 68], [8, 68], [9, 68], [52, 69], [158, 69], [178, 69],
  [19, 70], [20, 70], [52, 70], [158, 70], [178, 70], [18, 71], [21, 71], [52, 71], [158, 71],
  [178, 71], [18, 72], [21, 72], [8, 73], [9, 73], [19, 73], [20, 73], [48, 73], [49, 73],
  [50, 73], [164, 73], [165, 73], [7, 74], [10, 74], [164, 74], [165, 74], [8, 75], [10, 75],
  [3, 76], [9, 76], [2, 77], [4, 77], [1, 78], [4, 78], [2, 79], [3, 79], [58, 79], [59, 79],
  [60, 79], [40, 80], [41, 80], [40, 81], [42, 81], [41, 82], [50, 83], [51, 83], [165, 83],
  [15, 84], [16, 84], [50, 84], [51, 84], [164, 84], [166, 84], [10, 85], [11, 85], [14, 85],
  [17, 85], [164, 85], [167, 85], [10, 86], [11, 86], [15, 86], [16, 86], [43, 86], [44, 86],
  [165, 86], [166, 86], [43, 87], [44, 87], [37, 92], [38, 92], [39, 92], [35, 99], [36, 99],
  [41, 99], [42, 99], [46, 99], [47, 99], [35, 100], [36, 100], [41, 100], [42, 100], [46, 100],
  [47, 100], [43, 106], [44, 106], [42, 107], [45, 107], [36, 108], [37, 108], [38, 108],
  [43, 108], [44, 108], [37, 109], [38, 109], [39, 109], [57, 110], [58, 110], [57, 111],
  [58, 111],
];

const gliderPattern: ArrayWithThreeElements<ArrayWithThreeElements<number>> = [
  [0, 1, 0],
  [0, 0, 1],
  [1, 1, 1],
];

const flippedGlider: ArrayWithThreeElements<ArrayWithThreeElements<number>> = [
  [1, 0, 0],
  [1, 0, 1],
  [1, 1, 0],
];

const placePattern = (
  patternToPlace: readonly (readonly number[])[],
  startX: number,
  startY: number,
) => {
  for (let y = 0; y < patternToPlace.length; y++) {
    const patternRow = patternToPlace[y];
    const gridY = startY + y;
    if (!patternRow || gridY < 0 || gridY >= height) continue;
    const rowOffset = gridY * width;
    for (let x = 0; x < patternRow.length; x++) {
      const gridX = startX + x;
      if (gridX >= 0 && gridX < width) {
        grid[rowOffset + gridX] = patternRow[x] === 1 ? 1 : 0;
      }
    }
  }
};

const updateGrid = () => {
  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    let alive = 0;
    for (let x = 0; x < width; x++) {
      if (grid[rowOffset + x]) {
        alive = 1;
        break;
      }
    }
    rowHasAlive[y] = alive;
  }

  for (let y = 0; y < height; y++) {
    const ym1 = y === 0 ? height - 1 : y - 1;
    const yp1 = y === height - 1 ? 0 : y + 1;
    const rowOffset = y * width;

    if (!rowHasAlive[ym1] && !rowHasAlive[y] && !rowHasAlive[yp1]) {
      nextGrid.fill(0, rowOffset, rowOffset + width);
      continue;
    }

    const rowM1 = ym1 * width;
    const rowP1 = yp1 * width;

    for (let x = 0; x < width; x++) {
      const xm1 = x === 0 ? width - 1 : x - 1;
      const xp1 = x === width - 1 ? 0 : x + 1;
      const neighbors =
        grid[rowM1 + xm1]! +
        grid[rowM1 + x]! +
        grid[rowM1 + xp1]! +
        grid[rowOffset + xm1]! +
        grid[rowOffset + xp1]! +
        grid[rowP1 + xm1]! +
        grid[rowP1 + x]! +
        grid[rowP1 + xp1]!;

      const isAlive = grid[rowOffset + x]!;
      nextGrid[rowOffset + x] =
        neighbors === 3 || (isAlive === 1 && neighbors === 2) ? 1 : 0;
    }
  }

  const temp = grid;
  grid = nextGrid;
  nextGrid = temp;
};

const drawGrid = () => {
  if (!canvas.value || !ctx) return;

  ctx.fillStyle = "rgba(13, 13, 15, 0.28)";
  ctx.fillRect(0, 0, canvas.value.width, canvas.value.height);

  ctx.fillStyle = "rgba(255, 157, 2, 0.14)";

  const cellDrawSize = renderCellSize - 1;
  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    const py = y * renderCellSize;
    for (let x = 0; x < width; x++) {
      if (grid[rowOffset + x]) {
        ctx.fillRect(x * renderCellSize, py, cellDrawSize, cellDrawSize);
      }
    }
  }
};

const stopLoop = () => {
  if (startTimer !== null) {
    clearTimeout(startTimer);
    startTimer = null;
  }
  if (tickTimer !== null) {
    clearInterval(tickTimer);
    tickTimer = null;
  }
  if (gliderInterval !== null) {
    clearInterval(gliderInterval);
    gliderInterval = null;
  }
};

const stepAndDraw = () => {
  if (reducedMotion || document.hidden) {
    stopLoop();
    return;
  }
  updateGrid();
  drawGrid();
};

const addRandomGlider = () => {
  if (document.hidden || reducedMotion) return;
  const pattern = Math.random() > 0.5 ? gliderPattern : flippedGlider;

  const padding = 10;
  const maxX = Math.max(1, width - pattern[0].length - 2 * padding);
  const maxY = Math.max(1, height - pattern.length - 2 * padding);
  const randomX = Math.floor(Math.random() * maxX) + padding;
  const randomY = Math.floor(Math.random() * maxY) + padding;

  placePattern(pattern, randomX, randomY);
};

const startLoop = () => {
  if (reducedMotion || document.hidden) return;
  if (tickTimer === null) {
    tickTimer = window.setInterval(stepAndDraw, stepIntervalMs);
  }
  if (gliderInterval === null) {
    gliderInterval = window.setInterval(addRandomGlider, 10000);
  }
};

const initGrid = () => {
  stopLoop();

  width = Math.ceil(window.innerWidth / cssCellSize);
  height = Math.ceil(window.innerHeight / cssCellSize);

  if (width < 1 || height < 1 || !canvas.value) return;

  ctx = canvas.value.getContext("2d", { alpha: false });
  if (!ctx) return;

  canvas.value.width = width * renderCellSize;
  canvas.value.height = height * renderCellSize;
  ctx.fillStyle = "#0d0d0f";
  ctx.fillRect(0, 0, canvas.value.width, canvas.value.height);

  grid = new Uint8Array(width * height);
  nextGrid = new Uint8Array(width * height);
  rowHasAlive = new Uint8Array(height);

  for (const [cx, cy] of INITIAL_LIVE_CELLS) {
    const gx = cx % width;
    const gy = cy % height;
    grid[gy * width + gx] = 1;
  }

  drawGrid();

  if (!reducedMotion && !document.hidden) {
    startTimer = window.setTimeout(() => {
      startTimer = null;
      startLoop();
    }, 1000);
  }
};

const handleResize = () => {
  if (resizeTimer !== null) {
    clearTimeout(resizeTimer);
  }
  resizeTimer = window.setTimeout(() => {
    resizeTimer = null;
    initGrid();
  }, 150);
};

const handleVisibilityChange = () => {
  if (document.hidden) {
    stopLoop();
  } else if (width === 0) {
    if (initTimer !== null) {
      clearTimeout(initTimer);
      initTimer = null;
    }
    initGrid();
  } else {
    startLoop();
  }
};

const handleMotionChange = (event: MediaQueryListEvent) => {
  reducedMotion = event.matches;
  if (reducedMotion) {
    stopLoop();
  } else if (width === 0) {
    if (initTimer !== null) {
      clearTimeout(initTimer);
      initTimer = null;
    }
    initGrid();
  } else {
    startLoop();
  }
};

onMounted(() => {
  motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  reducedMotion = motionQuery.matches;

  // Render the populated initial frame once idle, then begin ticking smoothly.
  initTimer = window.setTimeout(() => {
    initTimer = null;
    initGrid();
  }, 500);
  window.addEventListener("resize", handleResize, { passive: true });
  document.addEventListener("visibilitychange", handleVisibilityChange);
  motionQuery.addEventListener("change", handleMotionChange);
});

onUnmounted(() => {
  stopLoop();
  if (initTimer !== null) {
    clearTimeout(initTimer);
    initTimer = null;
  }
  if (resizeTimer !== null) {
    clearTimeout(resizeTimer);
    resizeTimer = null;
  }
  window.removeEventListener("resize", handleResize);
  document.removeEventListener("visibilitychange", handleVisibilityChange);
  motionQuery?.removeEventListener("change", handleMotionChange);
});
</script>

<style scoped>
.gol-canvas {
  image-rendering: pixelated;
}

/* Soft obsidian veil behind the reading column so live Game of Life cells stay
   crisp in the margins without competing with uncarded body text or links. */
.gol-readability-scrim {
  background: rgba(13, 13, 15, 0.78);
}

@media (min-width: 1024px) {
  .gol-readability-scrim {
    background: linear-gradient(
      90deg,
      rgba(13, 13, 15, 0) 0%,
      rgba(13, 13, 15, 0) max(0px, calc(50% - 615px)),
      rgba(13, 13, 15, 0.88) max(0px, calc(50% - 475px)),
      rgba(13, 13, 15, 0.88) min(100%, calc(50% + 475px)),
      rgba(13, 13, 15, 0) min(100%, calc(50% + 615px)),
      rgba(13, 13, 15, 0) 100%
    );
  }
}
</style>
