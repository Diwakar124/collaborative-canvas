const canvas = document.getElementById("drawingCanvas");
const ctx = canvas.getContext("2d");

canvas.width = window.innerWidth;
canvas.height = window.innerHeight - 60;

let drawing = false;
let tool = "pen";
let color = "#000000";
let size = 5;
let eraserSize = 30;
let lastX = 0;
let lastY = 0;
let points = [];

// Custom cursor preview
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

// Color & size pickers
document.getElementById("colorPicker").oninput = (e) => (color = e.target.value);
document.getElementById("sizePicker").oninput = (e) => (size = e.target.value);

// Eraser size buttons
document.getElementById("eraserIncrease").onclick = () => {
  eraserSize = Math.min(eraserSize + 5, 100);
};
document.getElementById("eraserDecrease").onclick = () => {
  eraserSize = Math.max(5, eraserSize - 5);
};

// Clear canvas
document.getElementById("clear").onclick = () => {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  socket.emit("clearCanvas");
};

// Pointer events for pen & mouse
canvas.addEventListener("pointerdown", startDrawing);
canvas.addEventListener("pointermove", draw);
canvas.addEventListener("pointerup", stopDrawing);
canvas.addEventListener("pointerleave", stopDrawing);

function getCanvasCoordinates(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

function startDrawing(e) {
  e.preventDefault();
  if (e.pointerType !== "pen" && e.pointerType !== "mouse") return;

  drawing = true;
  const { x, y } = getCanvasCoordinates(e);
  lastX = x;
  lastY = y;
  points = [{ x, y, pressure: e.pressure || 1 }];
}

function stopDrawing(e) {
  e.preventDefault();
  drawing = false;
  points = [];
  ctx.beginPath();
}

// Smooth line function
function smoothLine() {
  if (points.length < 3) return;
  const p0 = points[points.length - 3];
  const p1 = points[points.length - 2];
  const p2 = points[points.length - 1];

  const midX = (p0.x + p1.x + p2.x) / 3;
  const midY = (p0.y + p1.y + p2.y) / 3;
  const midPressure = (p0.pressure + p1.pressure + p2.pressure) / 3;

  ctx.beginPath();
  ctx.moveTo(lastX, lastY);
  ctx.lineTo(midX, midY);

  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = tool === "eraser" ? "#FFFFFF" : color;
  ctx.lineWidth =
    tool === "eraser"
      ? eraserSize * midPressure
      : tool === "brush"
      ? size * 2 * midPressure
      : size * midPressure;

  ctx.stroke();
  lastX = midX;
  lastY = midY;
}

function draw(e) {
  e.preventDefault();
  if (!drawing) return;
  if (e.pointerType !== "pen" && e.pointerType !== "mouse") return;

  const { x, y } = getCanvasCoordinates(e);
  const pressure = e.pressure || 1;

  points.push({ x, y, pressure });
  smoothLine();

  // Update cursor
  const currentSize = tool === "eraser" ? eraserSize : size;
  cursorPreview.style.left = e.pageX - currentSize / 2 + "px";
  cursorPreview.style.top = e.pageY - currentSize / 2 + "px";
  cursorPreview.style.width = currentSize + "px";
  cursorPreview.style.height = currentSize + "px";
  cursorPreview.style.display = "block";
  cursorPreview.style.borderColor = tool === "eraser" ? "red" : color;

  // Emit collaborative drawing
  socket.emit("draw", { x, y, color: ctx.strokeStyle, size: ctx.lineWidth });
}

// Remote drawing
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
