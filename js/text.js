// ══════════════════ FORMATAGE TEXTE ══════════════════
window.extractZapMentionHandles = text => {
  const handles = new Set();
  const expression = /(^|[^\w@])@([a-z0-9_]+)/gi;
  let match;
  const plainText = String(text || '').replace(/https?:\/\/[^\s]+/gi, ' ');
  while ((match = expression.exec(plainText))) handles.add(match[2].toLowerCase());
  return Array.from(handles);
};

window.applyFmt = (wrapper) => {
  const ta    = document.getElementById('compose-textarea');
  const start = ta.selectionStart;
  const end   = ta.selectionEnd;
  const sel   = ta.value.substring(start, end);
  const before= ta.value.substring(0, start);
  const after = ta.value.substring(end);
  const wLen = wrapper.length;
  if (before.endsWith(wrapper) && after.startsWith(wrapper)) {
    ta.value = before.slice(0,-wLen) + sel + after.slice(wLen);
    ta.setSelectionRange(start-wLen, end-wLen);
  } else {
    const placeholder = sel || 'texte';
    ta.value = before + wrapper + placeholder + wrapper + after;
    const ns = start + wLen;
    ta.setSelectionRange(ns, ns + placeholder.length);
  }
  ta.focus();
  updateComposeCount();
};

window.applyHeading = () => {
  const ta    = document.getElementById('compose-textarea');
  const start = ta.selectionStart;
  const lineStart = ta.value.lastIndexOf('\n', start-1)+1;
  const lineEnd   = ta.value.indexOf('\n', start);
  const end   = lineEnd === -1 ? ta.value.length : lineEnd;
  const line  = ta.value.substring(lineStart, end);
  const before= ta.value.substring(0, lineStart);
  const after = ta.value.substring(end);
  if (line.startsWith('# ')) {
    ta.value = before + line.slice(2) + after;
  } else {
    ta.value = before + '# ' + line + after;
  }
  ta.focus(); updateComposeCount();
};

window.applyQuote = () => {
  const ta    = document.getElementById('compose-textarea');
  const start = ta.selectionStart;
  const lineStart = ta.value.lastIndexOf('\n', start-1)+1;
  const lineEnd   = ta.value.indexOf('\n', start);
  const end   = lineEnd === -1 ? ta.value.length : lineEnd;
  const line  = ta.value.substring(lineStart, end);
  const before= ta.value.substring(0, lineStart);
  const after = ta.value.substring(end);
  if (line.startsWith('> ')) {
    ta.value = before + line.slice(2) + after;
  } else {
    ta.value = before + '> ' + line + after;
  }
  ta.focus(); updateComposeCount();
};

window.handleComposeKey = (e) => {
  if (window.handleMentionSuggestionKey?.(e)) return;
  if (e.ctrlKey || e.metaKey) {
    if (e.key === 'b') { e.preventDefault(); applyFmt('**'); }
    if (e.key === 'i') { e.preventDefault(); applyFmt('_'); }
    if (e.key === 'u') { e.preventDefault(); applyFmt('__'); }
  }
};

function renderText(raw, options = {}) {
  if (!raw) return '';
  let t = String(raw)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  t = t.replace(/(https?:\/\/[^\s<>"'\]\)]+)/g, (m, url) => {
    url = url.replace(/[.,!?;:'"]+$/, '');
    const decodedUrl = url.replace(/&amp;/g, '&');
    let parsedUrl;
    try {
      parsedUrl = new URL(decodedUrl, window.location.origin);
    } catch (error) {
      console.warn('Invalid URL in post text:', error);
      return url;
    }
    if (parsedUrl.origin === window.location.origin) {
      const path = `${parsedUrl.pathname}${parsedUrl.search}${parsedUrl.hash}`;
      return `<a href="${escH(path)}" class="post-link">${url}</a>`;
    }
    const yt = decodedUrl.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]+)/);
    if (yt) return `<div class="embed-video"><iframe src="https://www.youtube.com/embed/${yt[1]}" allowfullscreen></iframe></div>`;
    return `<a href="javascript:void(0)" onclick="confirmExternalLink('${encodeURIComponent(decodedUrl)}');return false;" class="post-link">${url}</a>`;
  });
  t = t.replace(/^# (.+)$/gm,'<strong style="font-size:1.05em;display:block;margin-bottom:2px">$1</strong>');
  t = t.replace(/^&gt; (.+)$/gm,'<span style="display:block;border-left:3px solid var(--zap);padding-left:.6rem;color:var(--text2);font-style:italic;margin:.2rem 0">$1</span>');
  t = t.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
  t = t.replace(/~~(.+?)~~/g,'<s>$1</s>');
  t = t.replace(/__(.+?)__/g,'<u>$1</u>');
  t = t.replace(/_(.+?)_/g,'<em>$1</em>');
  t = t.replace(/`(.+?)`/g,'<code>$1</code>');
  t = t.replace(/\n/g,'<br>');
  t = linkifyHashtags(t);
  return options.allowMentions === true ? linkifyMentions(t) : t;
}

function linkifyHashtags(markup) {
  let insideAnchor = false;
  return String(markup).split(/(<[^>]+>)/g).map(part => {
    if (part.startsWith('<')) {
      if (/^<a\b/i.test(part)) insideAnchor = true;
      if (/^<\/a\b/i.test(part)) insideAnchor = false;
      return part;
    }
    if (insideAnchor) return part;
    return part.replace(/(^|[^\p{L}\p{N}_#])#([\p{L}\p{N}_]+)/giu, (match, prefix, tag) =>
      `${prefix}<span class="zap-hashtag">#${tag}</span>`
    );
  }).join('');
}

function linkifyMentions(markup) {
  let insideAnchor = false;
  return String(markup).split(/(<[^>]+>)/g).map(part => {
    if (part.startsWith('<')) {
      if (/^<a\b/i.test(part)) insideAnchor = true;
      if (/^<\/a\b/i.test(part)) insideAnchor = false;
      return part;
    }
    if (insideAnchor) return part;
    return part.replace(/(^|[^\w@])@([a-z0-9_]+(?:[.-][a-z0-9_]+)*)/gi, (match, prefix, handle) =>
      `${prefix}<a class="post-link mention-link" href="/@${encodeURIComponent(handle.toLowerCase())}">@${handle}</a>`
    );
  }).join('');
}
