function enhanceChannels(root) {
  const list = root.querySelector('.reg-channel-list');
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

  function followHash() {
    const demo = root.querySelector('[data-max-demo]');
    if (location.hash === '#max-dialog' && demo) {
      activate('max');
      demo.open = true;
      demo.scrollIntoView({ block: 'start', inline: 'nearest' });
      return;
    }
    const selected = panels.find(panel => '#' + panel.id === location.hash);
    activate(selected?.dataset.regPanel || root.dataset.regDefault);
    if (selected) root.scrollIntoView({ block: 'start', inline: 'nearest' });
  }

  function pick(tab) {
    const panel = panels.find(item => '#' + item.id === tab.hash);
    activate(panel.dataset.regPanel);
    if (location.hash !== tab.hash) history.pushState(null, '', tab.hash);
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
  window.addEventListener('hashchange', followHash);
  followHash();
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

  function showResult(message) {
    if (message) result.querySelector('p').textContent = message;
    form.hidden = true;
    section.querySelector('.reg-form-heading').hidden = true;
    result.hidden = false;
    result.querySelector('h4').focus();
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
        showResult(typeof reply.message === 'string' ? reply.message : '');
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
  enhanceChannels(root);
  const form = root.querySelector('[data-reg-form]');
  if (form) enhanceForm(form);
  if (root.querySelector('[data-max-demo]')) import('./registration-demo.js');
}
