import { ifReadyDB, loadDraft, saveDraft, saveBlobToDB } from "./database.js";
import { showSuccessFeedback, showErrorFeedback } from "./toast.js";

const editorPage = document.querySelector("#editor");

// config

const backgroundColor = "#fff";
let scale = 2;
let color = "#000";
let isEraser = false;
const defaultSize = 10;
let brushSize = defaultSize;

// canvas init

const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");
ctx.lineCap = "round";
ctx.lineJoin = "round";
let rect = canvas.getBoundingClientRect();

// dynamic cursor

const brushCursor = document.querySelector("#cursor");
const svgNamespace = "http://www.w3.org/2000/svg";

// fn that redraws cursor UI on canvas
const redrawBrushCursor = () => {
  const diameter = brushSize / scale;
  const strokeWidth = 1;
  const center = diameter / 2;
  const radius = Math.max(center - strokeWidth / 2, 0.5);
  const svg = document.createElementNS(svgNamespace, "svg");
  const outerCircle = document.createElementNS(svgNamespace, "circle");
  const innerCircle = document.createElementNS(svgNamespace, "circle");

  brushCursor.style.width = `${diameter}px`;
  brushCursor.style.height = `${diameter}px`;

  svg.setAttribute("width", String(diameter));
  svg.setAttribute("height", String(diameter));
  svg.setAttribute("viewBox", `0 0 ${diameter} ${diameter}`);

  for (const circle of [outerCircle, innerCircle]) {
    circle.setAttribute("cx", String(center));
    circle.setAttribute("cy", String(center));
    circle.setAttribute("r", String(radius));
    circle.setAttribute("fill", "none");
  }

  outerCircle.setAttribute("stroke", "#fff");
  outerCircle.setAttribute("stroke-width", String(strokeWidth + 1));

  innerCircle.setAttribute("stroke", "#111");
  innerCircle.setAttribute("stroke-width", String(strokeWidth));

  svg.append(outerCircle, innerCircle);
  brushCursor.replaceChildren(svg);
};

// fn that updates cursor position on canvas
const positionBrushCursor = (clientX, clientY) => {
  const diameter =
    brushCursor.getBoundingClientRect().width || brushSize / scale;
  brushCursor.style.left = `${clientX - diameter / 2}px`;
  brushCursor.style.top = `${clientY - diameter / 2}px`;
};

const showBrushCursor = () => {
  brushCursor.classList.toggle("visible", true);
};

const hideBrushCursor = () => {
  brushCursor.classList.toggle("visible", false);
};

// responsive canvas

// refresh geometry before drawing as scrolling can change the canvas position
const updateCanvasRect = () => {
  rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const nextScale = canvas.width / rect.width;
  if (scale !== nextScale) {
    scale = nextScale;
    redrawBrushCursor();
  }
};

window.addEventListener("resize", updateCanvasRect);

updateCanvasRect();

// drawing

let isDrawing = false;

let points = [];
let renderFrame = null;
let strokeStart = null;

const clearCanvas = () => {
  cancelAnimationFrame(renderFrame);
  renderFrame = null;
  isDrawing = false;
  points = [];
  strokeStart = null;
  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
};

clearCanvas();

// keep one draft separate from saved gallery images
let isRestoringDraft = true;
let isSaving = false;
let draftWrites = Promise.resolve();

const exportCanvas = () =>
  new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Canvas export returned no image"));
    });
  });

loadDraft()
  .then(async (blob) => {
    if (!blob) return;
    const image = await createImageBitmap(blob);
    ctx.drawImage(image, 0, 0);
    image.close();
  })
  .catch((error) => {
    showErrorFeedback(
      "Couldn't restore draft. Local storage may be unavailable.",
      error,
    );
  })
  .finally(() => {
    isRestoringDraft = false;
  });

const persistDraft = () => {
  // capture immediately but write in order so older exports cannot replace newer work
  draftWrites = Promise.all([draftWrites, exportCanvas()])
    .then(([, blob]) => saveDraft(blob))
    .catch((error) => {
      showErrorFeedback(
        "Couldn't keep draft. Download a copy to keep your work.",
        error,
      );
    });
};

const clearButton = document.querySelector("button#clear");
const undoClearButton = document.querySelector("button#undo-clear");
let clearedImage = null;

clearButton.addEventListener("click", () => {
  if (isRestoringDraft || isSaving) return;
  if (!clearedImage) {
    clearedImage = ctx.getImageData(0, 0, canvas.width, canvas.height);
  }
  clearCanvas();
  persistDraft();
  undoClearButton.hidden = false;
  if (window.matchMedia("(max-width: 650px)").matches) {
    undoClearButton.focus({ preventScroll: true });
  }
});

undoClearButton.addEventListener("click", () => {
  if (isRestoringDraft || isSaving) return;
  if (!clearedImage) return;
  ctx.putImageData(clearedImage, 0, 0);
  persistDraft();
  clearedImage = null;
  undoClearButton.hidden = true;
  clearButton.focus();
});

// cursor pointer events

canvas.addEventListener("pointerenter", (e) => {
  updateCanvasRect();
  positionBrushCursor(e.clientX, e.clientY);
  showBrushCursor();
});
canvas.addEventListener("pointerleave", () => {
  hideBrushCursor();
});

// drawing pointer events
const finishStroke = () => {
  cancelAnimationFrame(renderFrame);
  renderFrame = null;
  render(true);
  points = [];
  strokeStart = null;
  isDrawing = false;
  persistDraft();
};

canvas.addEventListener("pointerdown", (e) => {
  if (isRestoringDraft || isSaving) return;
  clearedImage = null;
  undoClearButton.hidden = true;
  canvas.setPointerCapture(e.pointerId);
  isDrawing = true;
  points = [];
  strokeStart = null;
  tryDraw(e);
});
document.addEventListener("pointerup", (e) => {
  if (!isDrawing) return;
  tryDraw(e);
  canvas.releasePointerCapture(e.pointerId);
  finishStroke();
});
canvas.addEventListener("pointercancel", () => {
  if (!isDrawing) return;
  finishStroke();
});
canvas.addEventListener("pointermove", (e) => {
  tryDraw(e);
  positionBrushCursor(e.clientX, e.clientY);
});

// toolbar events

const form = document.querySelector("form");
form.addEventListener("submit", (e) => {
  e.preventDefault();
});

const colorInput = document.querySelector("input[type=color]");
colorInput.addEventListener("change", (e) => {
  color = e.target.value;
});

const sizeInput = document.querySelector("input[type=range]");
const sizeInput2 = document.querySelector("input[type=number]");
const minSize = Number(sizeInput.min);
const maxSize = Number(sizeInput.max);

// fn that calculates expected brush size
const clampSizeValue = (value) => {
  const parsedValue = Number(value);

  if (!Number.isFinite(parsedValue)) {
    return null;
  }

  return Math.min(maxSize, Math.max(minSize, Math.round(parsedValue)));
};

const updateBrushSize = (value) => {
  sizeInput.value = value;
  sizeInput2.value = value;
  sizeInput2.setCustomValidity("");

  // small increments at small size, large increments at large (classic brush size UX)
  brushSize = 1 + Math.pow(value / maxSize, 2) * 300;
  redrawBrushCursor();
};

// fn for numeral input which allows arbitrary values
const validateSizeField = (value) => {
  if (value.trim() === "") {
    sizeInput2.setCustomValidity(
      `Enter a size between ${minSize} and ${maxSize}.`,
    );
    return false;
  }

  const parsedValue = Number(value);
  if (
    !Number.isFinite(parsedValue) ||
    parsedValue < minSize ||
    parsedValue > maxSize
  ) {
    sizeInput2.setCustomValidity(
      `Size must stay between ${minSize} and ${maxSize}.`,
    );
    return false;
  }

  sizeInput2.setCustomValidity("");
  return true;
};

const commitSizeValue = (value) => {
  const normalizedValue = clampSizeValue(value);

  // clamp can return non-null
  if (normalizedValue === null) {
    sizeInput2.reportValidity();
    updateBrushSize(sizeInput.value);
    return;
  }

  updateBrushSize(normalizedValue);
};

sizeInput.addEventListener("input", (e) => {
  commitSizeValue(e.target.value);
});

sizeInput2.addEventListener("input", (e) => {
  const rawValue = e.target.value;

  if (!validateSizeField(rawValue)) {
    return;
  }

  commitSizeValue(rawValue);
});

sizeInput2.addEventListener("change", (e) => {
  commitSizeValue(e.target.value);
});

updateBrushSize(defaultSize);

// 1 tool can be active at a time, either Brush or Eraser
const brushButton = document.querySelector("#brush");
const eraserButton = document.querySelector("#eraser");
brushButton.addEventListener("click", () => {
  isEraser = false;
  brushButton.classList.toggle("active", true);
  eraserButton.classList.toggle("active", false);
  brushButton.setAttribute("aria-pressed", "true");
  eraserButton.setAttribute("aria-pressed", "false");
});
eraserButton.addEventListener("click", () => {
  isEraser = true;
  brushButton.classList.toggle("active", false);
  eraserButton.classList.toggle("active", true);
  brushButton.setAttribute("aria-pressed", "false");
  eraserButton.setAttribute("aria-pressed", "true");
});

// save image to db

const saveButton = document.querySelector("button#save");
const handleSaveError = (error) => {
  showErrorFeedback("Couldn't save drawing. Try again.", error);
};

saveButton.addEventListener("click", async () => {
  if (isRestoringDraft || isSaving) return;
  isSaving = true;
  try {
    await draftWrites;
    await new Promise((resolve, reject) => ifReadyDB(resolve, reject));
    const blob = await exportCanvas();
    const id = await new Promise((resolve, reject) => {
      saveBlobToDB(blob, resolve, reject);
    });
    clearCanvas();
    clearedImage = null;
    undoClearButton.hidden = true;
    showSuccessFeedback("Saved to gallery");
    document.dispatchEvent(new CustomEvent("drawing-saved", { detail: id }));
  } catch (error) {
    handleSaveError(error);
  } finally {
    isSaving = false;
  }
});

// download image to filesystem

const downloadButton = document.querySelector("button#download");
downloadButton.addEventListener("click", () => {
  let url;
  try {
    url = canvas.toDataURL();
  } catch (error) {
    showErrorFeedback("Couldn't download drawing. Try again.", error);
    return;
  }
  const a = document.createElement("a");
  a.href = url;
  a.download = new Date(Date.now()).toISOString() + ".png";
  a.click();
  a.remove();
  showSuccessFeedback("Download started");
});

// drawing

// logical draw
const draw = (x, y) => {
  points.push({ x, y });
};

// Draw completed curves once; defer the unfinished tail until release.
const render = (finish = false) => {
  if (points.length === 0) return;

  const strokeColor = isEraser ? backgroundColor : color;
  strokeStart ??= points[0];
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = strokeColor;
  ctx.lineWidth = brushSize;

  if (points.length > 2) {
    ctx.beginPath();
    ctx.moveTo(strokeStart.x, strokeStart.y);
    for (let i = 1; i < points.length - 1; i++) {
      strokeStart = {
        x: (points[i].x + points[i + 1].x) / 2,
        y: (points[i].y + points[i + 1].y) / 2,
      };
      ctx.quadraticCurveTo(points[i].x, points[i].y, strokeStart.x, strokeStart.y);
    }
    ctx.stroke();
    points = points.slice(-2);
  }

  const last = points[points.length - 1];
  if (finish) {
    ctx.beginPath();
    if (strokeStart.x === last.x && strokeStart.y === last.y) {
      ctx.arc(last.x, last.y, brushSize / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.moveTo(strokeStart.x, strokeStart.y);
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
  }
};

// draw if app logic allows, render
const tryDraw = (e) => {
  e.preventDefault();
  updateCanvasRect();
  if (isDrawing) {
    const samples = e.getCoalescedEvents?.();
    const events = samples?.length ? samples : [e];

    // store canvas coordinates so resizing cannot move earlier stroke points
    for (const sample of events) {
      draw(
        (sample.clientX - rect.left) * scale,
        (sample.clientY - rect.top) * (canvas.height / rect.height),
      );
    }

    if (renderFrame === null) {
      renderFrame = requestAnimationFrame(() => {
        renderFrame = null;
        render();
      });
    }
  }
};

// navigation

export const showEditor = () => {
  editorPage.style.display = "flex";
  updateCanvasRect();

  requestAnimationFrame(() => {
    sizeInput2.focus({ preventScroll: true });
  });
};

export const hideEditor = () => {
  editorPage.style.display = "none";
};
