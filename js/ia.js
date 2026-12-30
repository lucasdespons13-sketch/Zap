const AI_ENDPOINT = 'https://zap-ai-cors.lpgamer299.workers.dev/api/chat';
const AI_MODEL = 'llama3.2:3b';
const AI_SYSTEM_PROMPT = 'Tu es l’assistant IA de ZAP, un réseau social gaming. Réponds de manière concise et naturelle en français.';
const AI_HISTORY_LIMIT = 20;

let aiConversation = [];
let aiRequestPending = false;

function setAIStatus(text, isOffline = false) {
  const status = document.getElementById('ia-status');
  const label = status?.querySelector('.ia-status-text');
  if (label) label.textContent = text;
  status?.classList.toggle('is-offline', isOffline);
}

function appendAIMessage(role, content, isError = false) {
  const log = document.getElementById('ia-log');
  const empty = document.getElementById('ia-empty');
  if (!log) return null;
  if (empty) empty.hidden = true;

  const message = document.createElement('article');
  message.className = `msg-box ${role === 'user' ? 'msg-user' : 'msg-ai'}${isError ? ' ia-error' : ''}`;
  message.setAttribute('aria-label', role === 'user' ? 'Ton message' : 'Réponse de l’assistant IA');

  const author = document.createElement('b');
  author.textContent = role === 'user' ? 'Toi' : 'Assistant IA';
  const body = document.createElement('p');
  body.textContent = content;
  message.append(author, body);
  log.appendChild(message);
  log.scrollTop = log.scrollHeight;
  return message;
}

window.showIA = () => {
  hideAllViews();
  const view = document.getElementById('ia-view');
  if (!view) return;
  view.style.display = 'block';
  const rightColumn = document.querySelector('.right-col');
  if (rightColumn) rightColumn.style.display = 'none';
  setNavActive('nav-plus');
};

window.clearAIConversation = () => {
  if (aiRequestPending) return;
  aiConversation = [];
  const log = document.getElementById('ia-log');
  const empty = document.getElementById('ia-empty');
  if (log && empty) {
    log.replaceChildren(empty);
    empty.hidden = false;
  }
  setAIStatus('Prête');
  document.getElementById('ia-input')?.focus({ preventScroll: true });
};

window.handleAIInputKeydown = event => {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
  event.preventDefault();
  event.currentTarget.form?.requestSubmit();
};

window.sendAIMessage = async event => {
  event.preventDefault();
  if (aiRequestPending) return;
  const input = document.getElementById('ia-input');
  const message = input?.value.trim();
  if (!input || !message) return;

  const sendButton = document.getElementById('ia-send-button');
  const clearButton = document.getElementById('ia-clear-button');
  aiRequestPending = true;
  input.disabled = true;
  if (sendButton) sendButton.disabled = true;
  if (clearButton) clearButton.disabled = true;

  appendAIMessage('user', message);
  const pendingMessage = appendAIMessage('assistant', 'L’assistant prépare une réponse…');
  pendingMessage?.classList.add('ia-thinking');
  setAIStatus('Réflexion…');

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 60000);
  try {
    const response = await fetch(AI_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: AI_MODEL,
        messages: [
          { role: 'system', content: AI_SYSTEM_PROMPT },
          ...aiConversation.slice(-AI_HISTORY_LIMIT),
          { role: 'user', content: message }
        ],
        stream: false
      }),
      signal: controller.signal
    });

    if (!response.ok) throw new Error(`Erreur HTTP ${response.status}`);
    const data = await response.json();
    const answer = typeof data?.message?.content === 'string' ? data.message.content.trim() : '';
    if (!answer) throw new Error('La réponse IA est vide ou invalide.');

    aiConversation.push(
      { role: 'user', content: message },
      { role: 'assistant', content: answer }
    );
    aiConversation = aiConversation.slice(-AI_HISTORY_LIMIT);
    input.value = '';
    pendingMessage?.remove();
    appendAIMessage('assistant', answer);
    setAIStatus('Prête');
  } catch (error) {
    console.error('Erreur IA ZAP :', error);
    pendingMessage?.remove();
    appendAIMessage(
      'assistant',
      error.name === 'AbortError'
        ? 'Le service IA met trop de temps à répondre. Réessaie dans un instant.'
        : 'L’IA locale est actuellement hors ligne.',
      true
    );
    setAIStatus('Service indisponible', true);
  } finally {
    window.clearTimeout(timeoutId);
    aiRequestPending = false;
    input.disabled = false;
    if (sendButton) sendButton.disabled = false;
    if (clearButton) clearButton.disabled = false;
    input.focus({ preventScroll: true });
  }
};
