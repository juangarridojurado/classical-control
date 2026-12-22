// ---------------------------------------------------------------- shared/js/help.js
// Button «?»: show or hide the help panel.
document.getElementById('hbtn').addEventListener('click', function () {
  var panel = document.getElementById('hlp'), open = panel.hidden;
  panel.hidden = !open;
  this.setAttribute('aria-expanded', open);
});
