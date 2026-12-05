const questions = {
  name: { label: 'Имя и фамилия', prompt: 'Как вас зовут?', sample: 'Анна Волкова', max: 120, edit: 'Изменить имя' },
  organization: { label: 'Организация', prompt: 'Какую организацию вы представляете?', sample: 'Мастерская «Пример»', max: 180, edit: 'Изменить организацию' },
  email: { label: 'Электронная почта', prompt: 'Укажите электронную почту.', sample: 'anna@example.org', max: 254, edit: 'Изменить почту' },
};
const order = Object.keys(questions);

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function button(text, className, run) {
  const node = element('button', className, text);
  node.type = 'button';
  node.addEventListener('click', run);
  return node;
}

function startDemo(host) {
  const values = {};
  let editing = false;
  host.replaceChildren();
  const header = element('div', 'chatdemo-bar');
  const identity = element('strong', 'chatdemo-name', 'Бот форума');
  header.append(identity);
  const status = element('span', 'chatdemo-progress');
  header.append(status);
  const history = element('ol', 'chatdemo-log');
  history.setAttribute('aria-label', 'История пробного диалога');
  history.tabIndex = 0;
  const current = element('div', 'chatdemo-current');
  const hint = element('p', 'chatdemo-note', 'Пробный диалог. Ответы видны только на этой странице. Можно воспользоваться готовыми примерами.');
  host.append(header, hint, history, current);

  function addLine(speaker, text) {
    const line = element('li', 'chatdemo-line');
    line.dataset.speaker = speaker;
    const who = element('span', 'chatdemo-who', speaker === 'bot' ? 'Бот форума: ' : 'Вы: ');
    line.append(who, document.createTextNode(text));
    history.append(line);
    history.scrollTop = history.scrollHeight;
  }

  function scene(step, prompt, progress, focus = true) {
    host.dataset.step = step;
    status.textContent = progress;
    current.replaceChildren();
    const title = element('h4', 'chatdemo-question', prompt);
    title.tabIndex = -1;
    current.append(title);
    if (focus) title.focus({ preventScroll: true });
  }

  function cancel() {
    history.replaceChildren();
    for (const key of order) delete values[key];
    scene('cancelled', 'Заполнение остановлено', 'Отменено');
    current.append(button('Начать заново', 'chatdemo-go', () => startDemo(host)));
  }

  function finish() {
    history.replaceChildren();
    for (const key of order) delete values[key];
    scene('done', 'Пробная заявка готова', 'Готово');
    current.append(element('p', 'chatdemo-note', 'В рабочем чате бот подтвердит получение данных и напомнит, что на одну почту оформляется одна заявка. Здесь показан пример диалога.'),
      button('Пройти ещё раз', 'chatdemo-secondary', () => startDemo(host)));
  }

  function review() {
    scene('review', 'Проверьте заявку', 'Проверка');
    const list = element('dl', 'chatdemo-review');
    for (const key of order) {
      const row = element('div', 'chatdemo-review-row');
      const label = element('dt', '', questions[key].label);
      const value = element('dd', '', values[key]);
      const edit = button('Изменить', 'chatdemo-edit', () => {
        editing = true;
        ask(key);
      });
      edit.setAttribute('aria-label', questions[key].edit);
      row.append(label, value, edit);
      list.append(row);
    }
    const actions = element('div', 'chatdemo-actions');
    actions.append(button('Подтвердить заявку', 'chatdemo-go', finish), button('Отменить', 'chatdemo-secondary', cancel));
    current.append(list, actions);
  }

  function ask(key) {
    const field = questions[key];
    const index = order.indexOf(key);
    scene(key, field.prompt, editing ? 'Исправление' : (index + 1) + ' из 3');
    const form = element('form', 'chatdemo-composer');
    form.method = 'dialog';
    form.autocomplete = 'off';
    form.noValidate = true;
    const input = element('input', 'chatdemo-input');
    input.type = key === 'email' ? 'email' : 'text';
    input.required = true;
    input.maxLength = field.max;
    input.placeholder = field.sample;
    input.autocomplete = 'off';
    input.setAttribute('aria-label', field.label);
    if (editing) input.value = values[key];
    const send = element('button', 'chatdemo-send', 'Ответить');
    send.type = 'submit';
    const error = element('p', 'chatdemo-error');
    error.setAttribute('role', 'alert');
    error.id = 'chatdemo-error-' + key;
    input.setAttribute('aria-describedby', error.id);
    const actions = element('div', 'chatdemo-actions');
    const sample = button(key === 'name' ? 'Имя из профиля' : 'Ответить примером', 'chatdemo-secondary', () => accept(field.sample));
    actions.append(sample, button('Отменить', 'chatdemo-secondary', cancel));
    function accept(value) {
      const text = value.trim();
      const good = key === 'email'
        ? text.length <= field.max && /^[^\s@]+@[^\s@]+\.[^\s@.]+$/.test(text)
        : [...text].length >= 2 && [...text].length <= field.max && !/[\p{C}\p{Zl}\p{Zp}]/u.test(text);
      if (!good) {
        error.textContent = key === 'email' ? 'Проверьте адрес, например anna@example.org.' : 'Введите от 2 до ' + field.max + ' символов одной строкой.';
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        return;
      }
      values[key] = key === 'email' ? text.toLowerCase() : text;
      addLine('bot', field.prompt);
      addLine('you', values[key]);
      if (editing || index === order.length - 1) {
        editing = false;
        review();
      } else ask(order[index + 1]);
    }
    input.addEventListener('input', () => { input.removeAttribute('aria-invalid'); error.textContent = ''; });
    form.addEventListener('submit', event => { event.preventDefault(); accept(input.value); });
    form.append(input, send);
    current.append(form, error, actions);
  }

  scene('consent', 'Начнём регистрацию?', 'Начало', false);
  const terms = element('details', 'chatdemo-terms');
  terms.append(element('summary', '', 'Условия в демоверсии'), element('p', 'chatdemo-note',
    'Здесь можно пройти пример без отправки данных. В рабочем боте на этом шаге откроется документ организатора об обработке персональных данных.'));
  current.append(terms);
  const actions = element('div', 'chatdemo-actions');
  actions.append(button('Даю согласие', 'chatdemo-go', () => {
    addLine('bot', 'Понадобятся имя, организация и электронная почта.');
    addLine('you', 'Даю согласие');
    ask('name');
  }), button('Отменить', 'chatdemo-secondary', cancel));
  current.append(actions);
}

for (const disclosure of document.querySelectorAll('[data-max-demo]')) {
  const host = disclosure.querySelector('[data-max-demo-host]');
  if (!host) continue;
  function toggle() {
    if (disclosure.open && !host.dataset.step) startDemo(host);
    if (!disclosure.open && host.dataset.step) {
      host.replaceChildren();
      delete host.dataset.step;
    }
  }
  disclosure.addEventListener('toggle', toggle);
  toggle();
}
