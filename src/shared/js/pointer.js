// ---------------------------------------------------------------- shared/js/pointer.js
/** Position [x, y] inside the canvas of a mouse, pen or touch event (or of one touch). */
function canvasPoint(canvas, event) {
  const box = canvas.getBoundingClientRect();
  return [event.clientX - box.left, event.clientY - box.top];
}

/**
 * On touch screens the page keeps scrolling over a plot unless the finger starts on something
 * that can be dragged. isDraggable(x, y, touch) receives the position inside the canvas.
 */
function keepScrollUnless(canvas, isDraggable) {
  canvas.addEventListener('touchstart', event => {
    const touch = event.touches[0];
    if (event.touches.length === 1 && isDraggable(...canvasPoint(canvas, touch), touch)) event.preventDefault();
  }, { passive: false });
}
