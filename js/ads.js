// ══════════════════ PROPOSITIONS PUBLICITAIRES ══════════════════
const plusMenuView = document.getElementById('plus-view');
const plusMenuTriggers = [
  document.getElementById('nav-plus'),
  document.getElementById('mobile-nav-plus')
].filter(Boolean);
let plusMenuReturnFocus = null;

function positionPlusMenu() {
  if (!plusMenuView || plusMenuView.getAttribute('aria-hidden') === 'true') return;
  if (window.matchMedia('(max-width: 900px)').matches) {
    plusMenuView.style.removeProperty('left');
    plusMenuView.style.removeProperty('top');
    return;
  }

  const trigger = document.getElementById('nav-plus');
  if (!trigger) return;
  const triggerRect = trigger.getBoundingClientRect();
  const menuWidth = plusMenuView.offsetWidth;
  const menuHeight = plusMenuView.offsetHeight;
  const left = Math.max(12, Math.min(
    triggerRect.right + 12,
    window.innerWidth - menuWidth - 12
  ));
  const top = Math.max(12, Math.min(
    triggerRect.top,
    window.innerHeight - menuHeight - 12
  ));
  plusMenuView.style.left = `${left}px`;
  plusMenuView.style.top = `${top}px`;
}

window.closePlusMenu = (restoreFocus = false) => {
  if (!plusMenuView) return;
  plusMenuView.style.display = 'none';
  plusMenuView.setAttribute('aria-hidden', 'true');
  plusMenuTriggers.forEach(trigger => {
    trigger.setAttribute('aria-expanded', 'false');
    trigger.classList.remove('menu-open');
  });
  if (restoreFocus) plusMenuReturnFocus?.focus();
  plusMenuReturnFocus = null;
};

window.showPlus = () => {
  if (!plusMenuView) return;
  if (plusMenuView.getAttribute('aria-hidden') === 'false') {
    window.closePlusMenu();
    return;
  }

  const activeElement = document.activeElement;
  plusMenuReturnFocus = plusMenuTriggers.find(trigger => trigger === activeElement)
    || document.getElementById(window.matchMedia('(max-width: 900px)').matches ? 'mobile-nav-plus' : 'nav-plus');
  plusMenuView.style.display = 'block';
  plusMenuView.setAttribute('aria-hidden', 'false');
  plusMenuTriggers.forEach(trigger => {
    trigger.setAttribute('aria-expanded', 'true');
    trigger.classList.add('menu-open');
  });
  positionPlusMenu();
  plusMenuView.querySelector('.plus-card:not([style*="display: none"])')?.focus();
};

if (plusMenuView) {
  plusMenuView.addEventListener('click', event => {
    if (event.target instanceof Element && event.target.closest('.plus-card')) {
      window.closePlusMenu();
    }
  });
  document.addEventListener('click', event => {
    if (plusMenuView.getAttribute('aria-hidden') === 'true') return;
    if (!(event.target instanceof Element)) return;
    if (plusMenuView.contains(event.target) || event.target.closest('#nav-plus, #mobile-nav-plus')) return;
    window.closePlusMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && plusMenuView.getAttribute('aria-hidden') === 'false') {
      window.closePlusMenu(true);
    }
  });
  window.addEventListener('resize', positionPlusMenu);
  window.addEventListener('scroll', positionPlusMenu, true);
}

window.showAdProposal = () => {
  hideAllViews();
  const view = document.getElementById('ad-proposal-view');
  if (!view) return;
  view.style.display = 'block';
  setNavActive('nav-ads');
  const description = document.getElementById('ad-description');
  if (description && !description.dataset.bound) {
    description.dataset.bound = 'true';
    description.addEventListener('input', () => {
      document.getElementById('ad-description-count').textContent = description.value.length;
    });
  }
};

window.submitAdProposal = async event => {
  event.preventDefault();
  if (!window.currentUser) return;
  const brand = document.getElementById('ad-brand').value.trim();
  const title = document.getElementById('ad-title').value.trim();
  const description = document.getElementById('ad-description').value.trim();
  const link = document.getElementById('ad-link').value.trim();
  const image = document.getElementById('ad-image').value.trim();
  const contactEmail = document.getElementById('ad-contact-email').value.trim().toLowerCase();
  if (!/^https:\/\//i.test(link) || (image && !/^https:\/\//i.test(image))) {
    showToast('<i class="fas fa-ban"></i> Utilisez uniquement des liens HTTPS.');
    return;
  }
  const button = document.getElementById('ad-submit-btn');
  button.disabled = true;
  try {
    const user = window.currentUserData || {};
    const ref = db.collection('posts').doc();
    await ref.set({
      isAdvertisement: true, adBrand: brand, adTitle: title, adDescription: description,
      adLink: link, adImageURL: image || null, adContactEmail: contactEmail, text: description,
      authorId: window.currentUser.uid,
      authorName: user.displayName || window.currentUser.displayName || 'Annonceur',
      authorHandle: user.handle || 'annonceur', authorPhoto: user.photoURL || null,
      authorGrade: effectiveGrade(user), authorVerified: user.verified || false,
      authorTeamMember: user.teamMember === true,
      likes: [], commentCount: 0, status: 'pending', createdAt: fv.serverTimestamp()
    });
    notifyDiscordPending('Publicité : ' + brand, ref.id);
    document.getElementById('ad-proposal-form').reset();
    document.getElementById('ad-description-count').textContent = '0';
    showToast('<i class="fas fa-paper-plane"></i> Proposition envoyée pour validation.');
  } catch (error) {
    console.error('Ad proposal error:', error);
    showToast('<i class="fas fa-ban"></i> Impossible d’envoyer la proposition.');
  } finally {
    button.disabled = false;
  }
};
