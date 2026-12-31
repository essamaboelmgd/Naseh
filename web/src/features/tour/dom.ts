export function findVisible(selector: string) {
  return [...document.querySelectorAll<HTMLElement>(selector)].find((element) => {
    const { width, height } = element.getBoundingClientRect();
    return width > 0 && height > 0 && getComputedStyle(element).visibility !== 'hidden';
  });
}

/** Height covered at the bottom of the screen by the phone's tab bar. */
export function bottomInset() {
  const bar = findVisible('[data-tour-bar]');
  return bar ? window.innerHeight - bar.getBoundingClientRect().top : 0;
}
