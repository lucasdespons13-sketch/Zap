document.querySelectorAll('[data-error-retry]').forEach(button => {
  button.addEventListener('click', () => window.location.reload());
});
