const printButton = document.getElementById('print');
if (printButton) {
  printButton.addEventListener('click', () => window.print());
  printButton.hidden = false;
}
