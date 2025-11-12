// server/drawing-state.js
// Operations helper - small utilities for ops

function makeOp({ userId, color, width, points }) {
  return {
    userId,
    color,
    width,
    points: points || [],
    ts: Date.now(),
    active: true
  };
}

module.exports = { makeOp };
