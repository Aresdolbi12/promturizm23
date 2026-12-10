const modalStateKey = 'forumRegistrationDialog';

function enhanceChannels(root) {
  const list = root.querySelector('.reg-channel-list');
  if (!list) return (hash, navigate) => {
    if (navigate && hash === '#registration-site') root.scrollIntoView({ block: 'start', inline: 'nearest' });
  };
  const tabs = [...list.querySelectorAll('.reg-channel')];
  const panels = [...root.querySelectorAll('[data-reg-panel]')];

  function activate(channel) {
    for (const panel of panels) {
      const selected = panel.dataset.regPanel === channel;
      const link = tabs.find(tab => tab.hash === '#' + panel.id);
      panel.hidden = !selected;
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', link.id);
      link.setAttribute('role', 'tab');
      link.setAttribute('aria-controls', panel.id);
      link.setAttribute('aria-selected', String(selected));
      link.tabIndex = selected ? 0 : -1;
    }
  }

  function show(hash, navigate, fallback = root.dataset.regDefault) {
    const demo = root.querySelector('[data-max-demo]');
    if (hash === '#max-dialog' && demo) {
      activate('max');
      demo.open = true;
      if (navigate) demo.scrollIntoView({ block: 'start', inline: 'nearest' });
      return;
    }
    const selected = panels.find(panel => '#' + panel.id === hash);
    activate(selected?.dataset.regPanel || fallback);
    if (navigate && selected) root.scrollIntoView({ block: 'start', inline: 'nearest' });
  }

  function pick(tab) {
    const panel = panels.find(item => '#' + item.id === tab.hash);
    activate(panel.dataset.regPanel);
    if (root.closest('dialog[open]')) history.replaceState({...history.state,[modalStateKey]:tab.hash}, '');
    else if (location.hash !== tab.hash) history.pushState(null, '', tab.hash);
  }

  list.setAttribute('role', 'tablist');
  for (const tab of tabs) {
    tab.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      pick(tab);
    });
    tab.addEventListener('keydown', event => {
      let index;
      switch (event.key) {
        case 'ArrowRight': index = (tabs.indexOf(tab) + 1) % tabs.length; break;
        case 'ArrowLeft': index = (tabs.indexOf(tab) + tabs.length - 1) % tabs.length; break;
        case 'Home': index = 0; break;
        case 'End': index = tabs.length - 1; break;
        case ' ': event.preventDefault(); pick(tab); return;
        default: return;
      }
      event.preventDefault();
      pick(tabs[index]);
      tabs[index].focus();
    });
  }
  return show;
}

function enhanceDialog(root, show) {
  const registrationHashes = new Set(['#registration']);
  for (const section of root.querySelectorAll('[data-reg-panel], [data-max-demo]')) registrationHashes.add('#' + section.id);
  if (typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) {
    window.addEventListener('hashchange', () => show(location.hash, true));
    show(location.hash, true);
    return;
  }
  const dialog = document.createElement('dialog');
  dialog.className = 'reg-dialog';
  dialog.setAttribute('aria-labelledby', 'reg-dialog-title');
  dialog.innerHTML = `<div class="reg-dialog-head">
    <div><p class="reg-dialog-brand">ЮгПромТуризм</p><h2 id="reg-dialog-title" tabindex="-1" autofocus>Регистрация на форум</h2></div>
    <button class="reg-dialog-close" type="button" aria-label="Закрыть окно регистрации"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
  </div><div class="reg-dialog-scroll"></div>`;
  document.body.append(dialog);
  const content = dialog.querySelector('.reg-dialog-scroll');
  const title = dialog.querySelector('h2');
  const footprint = document.createElement('div');
  footprint.setAttribute('aria-hidden', 'true');
  const proof = root.closest('#registration')?.querySelector('[data-book-proof]');
  const proofPosition = document.createComment('registration proof');
  const proofDetails = document.createElement('details');
  proofDetails.className = 'reg-dialog-proof';
  proofDetails.innerHTML = '<summary>Как имя будет выглядеть в бланке</summary>';
  let trigger;
  let returnURL;
  let returnPoint;
  let scrollRestoration = history.scrollRestoration;
  let backdropDown = false;

  function open(hash, anchor) {
    if (!dialog.open) {
      trigger = anchor || document.activeElement;
      returnURL = location.href;
      returnPoint = {left:scrollX, top:scrollY, behavior:'instant'};
      const style = getComputedStyle(root);
      for (const token of ['paper','ink','accent','on','muted','line','wash']) {
        dialog.style.setProperty('--dialog-'+token, style.getPropertyValue('--r-'+token));
      }
      dialog.style.fontFamily = style.fontFamily;
      dialog.style.setProperty('--reg-font', style.fontFamily);
      footprint.style.height = root.offsetHeight + 'px';
      root.replaceWith(footprint);
      content.append(root);
      if (proof) {
        proof.replaceWith(proofPosition);
        proofDetails.append(proof);
        content.append(proofDetails);
        proofDetails.open = false;
      }
      show(hash, false, root.querySelector('[data-reg-form]') ? 'site' : root.dataset.regDefault);
      dialog.showModal();
      content.scrollTop = 0;
      title.focus({preventScroll:true});
    } else show(hash, false);
  }

  function close(restoreFocus = true) {
    if (!dialog.open) return;
    dialog.close();
    footprint.replaceWith(root);
    if (proof) proofPosition.replaceWith(proof);
    if (restoreFocus && trigger instanceof HTMLElement && trigger.isConnected) {
      const focusTarget = trigger.getClientRects().length ? trigger : trigger.closest('details')?.querySelector('summary');
      focusTarget?.focus({preventScroll:true});
    }
  }
  function dismiss() {
    close();
    if (history.state?.[modalStateKey]) history.back();
  }
  function sync(event) {
    const savedChannel = history.state?.[modalStateKey];
    if (registrationHashes.has(savedChannel)) open(savedChannel);
    else {
      const returning = event?.type === 'popstate' && location.href === returnURL;
      close();
      show(location.hash, !returning && registrationHashes.has(location.hash));
      if (returning) {
        // History traversal can restore an old fragment *after* popstate.
        // An opener above a previously visited #registration-max must stay visible.
        const point = returnPoint, url = returnURL;
        requestAnimationFrame(() => {
          if (dialog.open || location.href !== url) return;
          window.scrollTo(point);
          if (document.activeElement === document.body && trigger?.getClientRects().length) trigger.focus({preventScroll:true});
          history.scrollRestoration = scrollRestoration;
        });
      }
      returnURL = undefined;
    }
  }

  // Capture the anchor before any theme-specific horizontal navigation handles it.
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element && event.target.closest('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')
        || link.origin !== location.origin || link.pathname !== location.pathname || link.search !== location.search) return;
    if (root.contains(link)) {
      if (dialog.open && registrationHashes.has(link.hash) && !link.classList.contains('reg-channel')) {
        event.preventDefault();
        event.stopPropagation();
        history.replaceState({...history.state,[modalStateKey]:link.hash}, '');
        show(link.hash, false);
        root.querySelector('[aria-selected="true"]')?.focus({preventScroll:true});
        content.scrollTop = 0;
      } else if (dialog.open && ['#program', '#contacts'].includes(link.hash)) {
        const destination = document.getElementById(link.hash.slice(1));
        if (!destination) return;
        event.preventDefault();
        event.stopPropagation();
        const state = {...history.state}; delete state[modalStateKey];
        history.replaceState(state, '', link.hash);
        close(false);
        history.scrollRestoration = scrollRestoration;
        if (!destination.hasAttribute('tabindex')) destination.tabIndex = -1;
        destination.focus({preventScroll:true}); destination.scrollIntoView();
      }
      return;
    }
    if (!registrationHashes.has(link.hash)) return;
    event.preventDefault();
    event.stopPropagation();
    link.closest('header details')?.removeAttribute('open');
    // Keep the underlying page URL and its scroll position as the return point.
    scrollRestoration = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    history.pushState({...history.state, [modalStateKey]:link.hash}, '');
    open(link.hash, link);
  }, true);

  dialog.querySelector('.reg-dialog-close').addEventListener('click', dismiss);
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
  const outside = event => {
    const bounds = dialog.getBoundingClientRect();
    return event.target === dialog && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom);
  };
  dialog.addEventListener('pointerdown', event => { backdropDown = outside(event); });
  dialog.addEventListener('click', event => { if (backdropDown && outside(event)) dismiss(); backdropDown = false; });
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const items = [...dialog.querySelectorAll('button,a[href],input,summary,[tabindex]')].filter(el =>
      el.tabIndex >= 0 && !el.disabled && el.getClientRects().length);
    const first = items[0], last = items[items.length-1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === title)) {
      event.preventDefault(); last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first?.focus();
    }
  });
  window.addEventListener('popstate', sync);
  window.addEventListener('hashchange', sync);
  sync();
}

const fieldMessages = {
  name: 'Введите имя и фамилию.',
  organization: 'Укажите название организации.',
  email: 'Введите адрес электронной почты.',
  consent: 'Для отправки заявки подтвердите согласие.',
};

function fieldError(input) {
  const key = input.dataset.regKey;
  if (input.type === 'checkbox') return input.checked ? '' : fieldMessages[key];
  const value = input.value.trim();
  if (!value) return fieldMessages[key];
  if (key === 'email') {
    const domain = value.slice(value.lastIndexOf('@') + 1);
    if (input.validity.typeMismatch || !domain.includes('.') || /^[.]|[.]$|[.]{2}/.test(domain)) {
      return 'Проверьте адрес. Например, anna@example.ru.';
    }
  } else if (Array.from(value).length < 2 || /[\p{C}\p{Zl}\p{Zp}]/u.test(value)) {
    return key === 'name' ? 'Введите имя одной строкой, минимум два символа.' : 'Введите название одной строкой, минимум два символа.';
  }
  if (input.validity.tooLong) return 'Сократите значение до ' + input.maxLength + ' символов.';
  return '';
}

function enhanceForm(form) {
  const demo = form.dataset.regForm === 'demo';
  const fields = [...form.querySelectorAll('[data-reg-key]')];
  const submit = form.querySelector('button[type="submit"]');
  const section = form.closest('.reg-site-body');
  const result = section.querySelector('[data-reg-result]');
  const delivery = form.querySelector('.reg-delivery');
  let sending = false;

  function validate(field) {
    const note = section.querySelector('#reg-' + field.dataset.regKey + '-error');
    const error = fieldError(field);
    note.textContent = error;
    note.hidden = !error;
    if (error) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
    return !error;
  }

  for (const field of fields) {
    field.addEventListener('blur', () => {
      if (field.value.trim() && field.type !== 'checkbox') validate(field);
    });
    field.addEventListener('input', () => {
      if (field.getAttribute('aria-invalid') === 'true') validate(field);
    });
  }

  function showResult(message, focus = true) {
    if (message) result.querySelector('h4').textContent = message;
    form.hidden = true;
    section.querySelector('.reg-form-heading').hidden = true;
    result.hidden = false;
    if (focus) result.querySelector('h4').focus();
  }

  form.addEventListener('submit', async event => {
    if (sending) {
      event.preventDefault();
      return;
    }
    for (const field of fields) {
      if (field.type !== 'checkbox') field.value = field.value.trim();
    }
    const invalid = fields.filter(field => !validate(field));
    if (invalid.length) {
      event.preventDefault();
      invalid[0].focus();
      return;
    }
    if (demo) {
      event.preventDefault();
      showResult();
      return;
    }
    if (!window.fetch || new URL(form.action).origin !== location.origin) return;
    event.preventDefault();
    const body = new URLSearchParams(new FormData(form));
    const submittedDialog = form.closest('dialog');
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20000);
    sending = true;
    delivery.hidden = true;
    submit.disabled = true;
    submit.textContent = 'Отправляем…';
    form.setAttribute('aria-busy', 'true');
    for (const field of fields) field.disabled = true;
    try {
      const response = await fetch(form.action, {
        method: 'POST', body, headers: { Accept: 'application/json' }, signal: controller.signal,
      });
      const reply = await response.json();
      if (!response.ok || reply?.ok !== true) {
        delivery.textContent = typeof reply?.message === 'string' && reply.message
          ? reply.message : 'Сервер не подтвердил приём заявки. Попробуйте ещё раз.';
        delivery.hidden = false;
      } else {
        showResult(typeof reply.message === 'string' ? reply.message : '', !submittedDialog || submittedDialog.open);
      }
    } catch {
      delivery.textContent = 'Не удалось получить подтверждение. Проверьте соединение и попробуйте ещё раз.';
      delivery.hidden = false;
    } finally {
      clearTimeout(timeout);
      sending = false;
      for (const field of fields) field.disabled = false;
      form.removeAttribute('aria-busy');
      submit.disabled = false;
      submit.textContent = 'Попробовать ещё раз';
    }
  });

  if (demo) {
    result.querySelector('button').addEventListener('click', () => {
      result.hidden = true;
      section.querySelector('.reg-form-heading').hidden = false;
      form.hidden = false;
      fields[0].focus();
    });
  }
  form.noValidate = true;
  submit.disabled = false;
}

for (const root of document.querySelectorAll('[data-registration]')) {
  const show = enhanceChannels(root);
  const form = root.querySelector('[data-reg-form]');
  if (form) enhanceForm(form);
  if (root.querySelector('[data-max-demo]')) import('./registration-demo.js');
  enhanceDialog(root, show);
}
