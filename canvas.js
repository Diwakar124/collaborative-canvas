const canvas = document.getElementById("drawingCanvas");
const ctx = canvas.getContext("2d");

// Set canvas dimensions
canvas.width = window.innerWidth;
canvas.height = window.innerHeight - 60;

let drawing = false;
let tool = "pen";
let color = "#000000";
let size = 5;
let eraserSize = 30; // default eraser size

// Create custom cursor circle
const cursorPreview = document.createElement("div");
cursorPreview.style.position = "absolute";
cursorPreview.style.pointerEvents = "none";
cursorPreview.style.border = "1px solid black";
cursorPreview.style.borderRadius = "50%";
cursorPreview.style.zIndex = "1000";
cursorPreview.style.display = "none";
document.body.appendChild(cursorPreview);

// Tool buttons
document.getElementById("pen").onclick = () => (tool = "pen");
document.getElementById("brush").onclick = () => (tool = "brush");
document.getElementById("eraser").onclick = () => (tool = "eraser");

document.getElementById("colorPicker").oninput = (e) => (color = e.target.value);
document.getElementById("sizePicker").oninput = (e) => (size = e.target.value);

document.getElementById("clear").onclick = () => {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  socket.emit("clearCanvas");
};

// Increase / decrease eraser size (no alert)
document.getElementById("eraserIncrease").onclick = () => {
  if (eraserSize < 100) eraserSize += 5;
  updateCursorPreview();
};

document.getElementById("eraserDecrease").onclick = () => {
  if (eraserSize > 5) eraserSize -= 5;
  updateCursorPreview();
};

// Pointer events (supports mouse + pen)
canvas.addEventListener("pointerdown", startDrawing);
canvas.addEventListener("pointerup", stopDrawing);
canvas.addEventListener("pointermove", draw);
canvas.addEventListener("pointerleave", stopDrawing);

function getCanvasCoordinates(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top,
  };
}

function startDrawing(e) {
  e.preventDefault();
  drawing = true;
  const { x, y } = getCanvasCoordinates(e);
  ctx.beginPath();
  ctx.moveTo(x, y);
}

function stopDrawing(e) {
  e.preventDefault();
  drawing = false;
  ctx.beginPath();
}

function updateCursorPreview(e) {
  const currentSize = tool === "eraser" ? eraserSize : size;
  cursorPreview.style.width = currentSize + "px";
  cursorPreview.style.height = currentSize + "px";
  cursorPreview.style.borderColor = tool === "eraser" ? "red" : color;
}

function draw(e) {
  e.preventDefault();
  if (e.pointerType !== "pen" && e.pointerType !== "mouse") return;

  const { x, y } = getCanvasCoordinates(e);

  // Update cursor position and size
  const currentSize = tool === "eraser" ? eraserSize : size;
  cursorPreview.style.left = e.pageX - currentSize / 2 + "px";
  cursorPreview.style.top = e.pageY - currentSize / 2 + "px";
  cursorPreview.style.display = "block";
  updateCursorPreview();

  if (!drawing) return;

  const pressure = e.pressure > 0 ? e.pressure : 1;

  if (tool === "eraser") {
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = eraserSize * pressure;
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = tool === "brush" ? size * 2 * pressure : size * pressure;
  }

  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y);

  socket.emit("draw", { x, y, color: ctx.strokeStyle, size: ctx.lineWidth });
}

// Handle drawing from others
socket.on("draw", (data) => {
  ctx.strokeStyle = data.color;
  ctx.lineWidth = data.size;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineTo(data.x, data.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(data.x, data.y);
});
