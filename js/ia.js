const AI_ENDPOINT = window.ZAP_AI_ENDPOINT || 'https://twins-obliged-overbook.ngrok-free.dev/chat_stream';
const AI_MODEL = window.ZAP_AI_MODEL || 'qwen3.6';

window.toggleIaChat = () => {
    const chat = document.getElementById('ia-floating-chat');
    if (!chat) return;
    chat.classList.toggle('open');
    if (chat.classList.contains('open')) document.getElementById('ia-floating-msg')?.focus();
};

async function send(event, inputId = 'msg', logsId = 'logs') {
    event?.preventDefault();
    const input = document.getElementById(inputId);
    const logs = document.getElementById(logsId);
    const text = input.value.trim();

    if (!text) return;

    logs.querySelector('.ia-empty, .ia-floating-empty')?.remove();
    logs.innerHTML += `<div class="msg-box msg-user"><b>Moi</b><span>${escapeHtml(text)}</span></div>`;
    
    const tempId = 'msg-' + Date.now();
    logs.innerHTML += `<div class="msg-box msg-ai" id="${tempId}"><b>IA ZAP</b><span id="text-${tempId}"><i>L'IA réfléchit<span class="loading-dots"></span></i></span></div>`;
    logs.scrollTop = logs.scrollHeight;
    input.value = '';

    const textElem = document.getElementById(`text-${tempId}`);
    let fullResponse = "";

    try {
        const response = await fetch(AI_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: AI_MODEL, prompt: text, message: text, stream: true })
        });
        if (!response.ok || !response.body) throw new Error(`AI HTTP ${response.status}`);

        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split("\n");

            for (const line of lines) {
                if (line.startsWith("data: ") || line.trim().startsWith('{')) {
                    const dataStr = line.startsWith("data: ") ? line.replace("data: ", "").trim() : line.trim();
                    if (dataStr === "[DONE]") break;

                    try {
                        const parsed = JSON.parse(dataStr);
                        const token = parsed.content || parsed.response || parsed.message?.content || '';
                        if (token) {
                            fullResponse += token;
                            textElem.innerHTML = marked.parse(fullResponse);
                            logs.scrollTop = logs.scrollHeight;
                        }
                    } catch (e) {}
                }
            }
        }
    } catch(e) {
        textElem.innerHTML = `<span class="ia-error">Connexion impossible. Lance Ollama avec le modèle <strong>${AI_MODEL}</strong> ou configure <code>window.ZAP_AI_ENDPOINT</code>.</span>`;
        console.error(e);
    }
}

function escapeHtml(str) {
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

