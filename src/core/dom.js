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
export function setStatus(text, isError = false) {
  document.querySelectorAll('.status').forEach((line) => {
    line.textContent = text;
    line.classList.toggle('error', isError);
  });
}

export function press(buttons, active) {
  buttons.forEach((button) => button.setAttribute('aria-pressed', button === active));
}
