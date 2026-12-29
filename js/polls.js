// ══════════════════ SONDAGES ══════════════════
window.togglePollBuilder = () => {
  pollActive = !pollActive;
  const wrap = document.getElementById('poll-builder-wrap');
  const btn  = document.getElementById('poll-toggle-btn');
  btn.classList.toggle('active', pollActive);
  if (pollActive) {
    wrap.innerHTML = buildPollBuilderHTML();
  } else {
    wrap.innerHTML = '';
  }
  document.getElementById('post-btn').disabled = false;
};

function buildPollBuilderHTML() {
  return `<div class="poll-builder" id="poll-builder">
    <div class="poll-builder-title">
      <span><i class="fas fa-chart-simple"></i> Sondage</span>
      <button class="poll-cancel-btn" onclick="togglePollBuilder()"><i class="fas fa-xmark"></i> Annuler</button>
    </div>
    <div id="poll-opts">
      <div class="poll-option-row"><input class="poll-option-input" placeholder="Option 1" maxlength="60"/><button class="poll-remove-btn" style="visibility:hidden"><i class="fas fa-xmark"></i></button></div>
      <div class="poll-option-row"><input class="poll-option-input" placeholder="Option 2" maxlength="60"/><button class="poll-remove-btn" style="visibility:hidden"><i class="fas fa-xmark"></i></button></div>
    </div>
    <button class="poll-add-btn" id="poll-add-btn" onclick="addPollOption()">+ Ajouter une option (max 4)</button>
    <div class="poll-footer">
      <span class="poll-duration-label">Durée :</span>
      <select class="poll-duration-sel" id="poll-duration">
        <option value="3600">1 heure</option>
        <option value="21600">6 heures</option>
        <option value="86400" selected>24 heures</option>
        <option value="604800">7 jours</option>
      </select>
    </div>
  </div>`;
}

window.addPollOption = () => {
  const opts = document.getElementById('poll-opts');
  const rows = opts.querySelectorAll('.poll-option-row');
  if (rows.length >= 4) { showToast('Maximum 4 options.'); return; }
  const idx = rows.length + 1;
  const div = document.createElement('div');
  div.className = 'poll-option-row';
  div.innerHTML = `<input class="poll-option-input" placeholder="Option ${idx}" maxlength="60"/>
    <button class="poll-remove-btn" onclick="removePollOption(this)"><i class="fas fa-xmark"></i></button>`;
  opts.appendChild(div);
  if (opts.querySelectorAll('.poll-option-row').length >= 4) {
    document.getElementById('poll-add-btn').style.display = 'none';
  }
  opts.querySelectorAll('.poll-remove-btn').forEach(b => b.style.visibility = 'visible');
};

window.removePollOption = (btn) => {
  const opts = document.getElementById('poll-opts');
  btn.closest('.poll-option-row').remove();
  document.getElementById('poll-add-btn').style.display = '';
  const rows = opts.querySelectorAll('.poll-option-row');
  if (rows.length <= 2) rows.forEach(r => r.querySelector('.poll-remove-btn').style.visibility = 'hidden');
};

function getPollData() {
  if (!pollActive) return null;
  const opts    = document.querySelectorAll('#poll-opts .poll-option-input');
  const options = Array.from(opts).map(i => i.value.trim()).filter(Boolean);
  if (options.length < 2) { showToast('Minimum 2 options pour le sondage.'); return false; }
  const secs    = parseInt(document.getElementById('poll-duration')?.value || '86400');
  const endsAt  = new Date(Date.now() + secs * 1000);
  return { options, votes: {}, endsAt: firebase.firestore.Timestamp.fromDate(endsAt) };
}

function buildPollHTML(postId, poll, authorId) {
  if (!poll || !poll.options) return '';
  const uid      = window.currentUser?.uid;
  const now      = new Date();
  const endsAt   = poll.endsAt?.toDate ? poll.endsAt.toDate() : new Date(poll.endsAt||0);
  const expired  = now > endsAt;
  const myVote   = poll.votes?.[uid];
  const hasVoted = myVote !== undefined;
  const total    = Object.keys(poll.votes||{}).length;
  const timeLeft = expired ? 'Terminé' : fmtPollTime(endsAt);

  if (!hasVoted && !expired) {
    const optHTML = poll.options.map((opt,i) => `
      <button class="poll-option-vote" onclick="votePoll('${postId}',${i})">
        <div class="poll-option-fill normal" style="width:0%"></div>
        <div class="poll-option-content">
          <span class="poll-option-text">${escH(opt)}</span>
        </div>
      </button>`).join('');
    return `<div class="poll-block">${optHTML}
      <div class="poll-meta"><span>${total} vote${total!==1?'s':''}</span><span>${timeLeft}</span></div>
    </div>`;
  }

  const counts = poll.options.map((_,i) =>
    Object.values(poll.votes||{}).filter(v=>v===i).length
  );
  const maxCount = Math.max(...counts, 1);
  const optHTML = poll.options.map((opt,i) => {
    const count = counts[i];
    const pct   = total > 0 ? Math.round(count/total*100) : 0;
    const isLeader = count === maxCount && count > 0;
    const isMyVote = myVote === i;
    const fillClass = isLeader ? 'leader' : isMyVote ? 'voted' : 'normal';
    return `<div class="poll-option-vote" style="cursor:default">
      <div class="poll-option-fill ${fillClass}" style="width:${pct}%"></div>
      <div class="poll-option-content">
        <span class="poll-option-text">${escH(opt)}</span>
        ${isMyVote?'<span class="poll-option-check"><svg viewBox="0 0 10 10"><polyline points="2,5 4.5,7.5 8,3"/></svg></span>':''}
        <span class="poll-option-pct">${pct}%</span>
      </div>
    </div>`;
  }).join('');
  return `<div class="poll-block">${optHTML}
    <div class="poll-meta">
      <span>${total} vote${total!==1?'s':''}</span>
      <span class="${expired?'closed':''}">${timeLeft}</span>
    </div>
  </div>`;
}

window.votePoll = async (postId, optionIndex) => {
  const uid = window.currentUser?.uid; if(!uid) return;
  const ref = db.collection('posts').doc(postId);
  try {
    const current = await ref.get();
    if (!current.exists) { showToast('Ce sondage n’existe plus.'); return; }
    const poll = current.data().poll;
    const endsAt = poll?.endsAt?.toDate ? poll.endsAt.toDate() : new Date(poll?.endsAt || 0);
    if (!poll?.options || !Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= poll.options.length) {
      showToast('Cette option de vote est invalide.');
      return;
    }
    if (poll.votes?.[uid] !== undefined) { showToast('Tu as déjà voté à ce sondage.'); return; }
    if (endsAt <= new Date()) { showToast('Ce sondage est terminé.'); return; }
    document.getElementById(`post-${postId}`)?.querySelectorAll('.poll-option-vote')
      .forEach(option => { option.disabled = true; });
    await ref.update({
      ['poll.votes.'+uid]: optionIndex
    });
    const userRef = db.collection('users').doc(uid);
    const rewarded = await db.runTransaction(async transaction => {
      const [postSnap, userSnap] = await Promise.all([
        transaction.get(ref),
        transaction.get(userRef)
      ]);
      if (!postSnap.exists || !userSnap.exists) return false;
      const post = postSnap.data();
      const pollData = post.poll || {};
      if (post.authorId !== uid
        || Object.keys(pollData.votes || {}).length !== 10
        || pollData.rewardClaimed === true) return false;
      const balance = userSnap.data().eclairs || 0;
      if (!Number.isSafeInteger(balance) || balance < 0
        || balance > Number.MAX_SAFE_INTEGER - 5) {
        throw new Error('Solde d’éclairs invalide.');
      }
      transaction.update(ref, { 'poll.rewardClaimed': true });
      transaction.update(userRef, {
        eclairs: balance + 5,
        lastPollRewardPostId: postId
      });
      return true;
    });
    if (rewarded) {
      showToast('<i class="fas fa-face-smile"></i> Ton sondage a atteint 10 votes ! +5 <i class="fas fa-bolt"></i>');
    }
  } catch(err) {
    console.error('Poll vote error:', err);
    document.getElementById(`post-${postId}`)?.querySelectorAll('.poll-option-vote')
      .forEach(option => { option.disabled = false; });
    showToast(err.code === 'permission-denied' ? 'Tu ne peux pas voter deux fois ou ce sondage est terminé.' : 'Impossible d’enregistrer ton vote.');
  }
};

function fmtPollTime(date) {
  const diff = date - new Date();
  if (diff <= 0) return 'Terminé';
  const h = Math.floor(diff/3600000);
  if (h < 1) return Math.floor(diff/60000)+'min restante';
  if (h < 24) return h+'h restante'+(h>1?'s':'');
  return Math.floor(h/24)+'j restant'+(Math.floor(h/24)>1?'s':'');
}
