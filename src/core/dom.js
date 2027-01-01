// Small helpers for reading and building the page.
export const $ = (selector) => document.querySelector(selector);

export function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// The icons themselves are at the top of index.html.
export const iconLink = (name) => `#i-${name}`;

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', iconLink(name));
  svg.append(use);
  return svg;
}

// Every screen has a line for messages. Only the open screen's line is seen and read out.
const statusLines = () => document.querySelectorAll('.status');

export function setStatus(text) {
  statusLines().forEach((line) => {
    line.textContent = text;
    line.classList.remove('warning');
  });
}

// A warning always says what is wrong, and then what to do about it.
// `button` is { text, run }, for when one tap can help.
export function fillWarning(element, title, advice, button) {
  element.replaceChildren(node('strong', '', title), node('span', '', advice));
  if (!button) return;
  const action = node('button', '', button.text);
  action.type = 'button';
  action.onclick = button.run;
  element.append(action);
}

export function warn(title, advice, button) {
  statusLines().forEach((line) => {
    line.classList.add('warning');
    fillWarning(line, title, advice, button);
  });
}

export function press(buttons, active) {
  buttons.forEach((button) => button.setAttribute('aria-pressed', button === active));
}
