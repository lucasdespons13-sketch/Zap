window.toggleIaChat = () => {
  const chat = document.getElementById('ia-floating-chat');
  if (chat) chat.classList.toggle('open');
};

window.send = event => {
  event?.preventDefault();
  const logs = document.getElementById('ia-floating-logs');
  if (!logs) return;
  const notice = document.createElement('p');
  notice.className = 'ia-error';
  notice.textContent = 'Le service IA ZAP est temporairement désactivé.';
  logs.appendChild(notice);
};
