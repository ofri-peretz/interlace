// The page every browser test tool drives: a to-do list with the things such suites check most
// (typing, clicking, filtering, storage, a delayed load, a dialog).
export function mount(root) {
  const markup = `
    <h1>Tasks</h1>
    <form><input aria-label="New task" /><button>Add</button></form>
    <p role="alert"></p>
    <ul></ul>
    <p id="count"></p>
    <button id="all">All</button> <button id="open">Open</button>
    <button id="load">Load sample</button> <button id="clear">Clear all</button>
    <dialog><p>Delete every task?</p><button id="yes">Yes</button></dialog>`;
  root.replaceChildren(document.createRange().createContextualFragment(markup));
  const $ = (s) => root.querySelector(s);
  let tasks = JSON.parse(localStorage.getItem('tasks') ?? '[]');
  let onlyOpen = false;
  const draw = () => {
    localStorage.setItem('tasks', JSON.stringify(tasks));
    $('ul').replaceChildren(
      ...tasks
        .filter((t) => !onlyOpen || !t.done)
        .map((t) => {
          const li = document.createElement('li');
          const box = Object.assign(document.createElement('input'), { type: 'checkbox' });
          box.checked = t.done;
          box.onchange = () => ((t.done = box.checked), draw());
          const remove = Object.assign(document.createElement('button'), { textContent: 'Remove' });
          remove.onclick = () => ((tasks = tasks.filter((x) => x !== t)), draw());
          li.append(box, t.text, remove);
          return li;
        }),
    );
    $('#count').textContent = `${tasks.filter((t) => !t.done).length} open`;
  };
  $('form').onsubmit = (e) => {
    e.preventDefault();
    const input = $('form input');
    const text = input.value.trim();
    $('[role=alert]').textContent = text ? '' : 'Type a task first';
    if (!text) return;
    tasks.push({ text, done: false });
    input.value = '';
    draw();
  };
  $('#all').onclick = () => ((onlyOpen = false), draw());
  $('#open').onclick = () => ((onlyOpen = true), draw());
  $('#load').onclick = () =>
    setTimeout(() => (tasks.push({ text: 'Sample', done: true }), draw()), 100);
  $('#clear').onclick = () => $('dialog').showModal();
  $('#yes').onclick = () => ((tasks = []), $('dialog').close(), draw());
  draw();
}
