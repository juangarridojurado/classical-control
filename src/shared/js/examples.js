// ---------------------------------------------------------------- shared/js/examples.js
/** Mark as pressed the button of a group whose data-<key> equals value. */
function markPressed(group, key, value) {
  for (const button of group.children) button.setAttribute('aria-pressed', button.dataset[key] === value);
}

/**
 * Create the example buttons (element #ej). Each example is an array whose first item is its key:
 * the text of the button is the translation 'e' + key. choose(example) is called on click.
 */
function exampleButtons(examples, choose) {
  $('ej').innerHTML = examples.map(e => `<button type="button" data-k="${e[0]}" data-i18n="e${e[0]}"></button>`).join('');
  $('ej').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) choose(examples.find(e => e[0] === button.dataset.k));
  });
}
