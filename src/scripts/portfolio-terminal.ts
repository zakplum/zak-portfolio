import stylesheetUrl from '../styles/terminal.css?url';
import { createCommands } from './terminal-commands';

const historyKey = 'portfolio-terminal-history';
const historyLimit = 100;
const welcome = "ZakOS [Version 1.0.0]\n\nWelcome, visitor.\nAn alternative way to explore my portfolio.\n\nType 'help' to get started.";

function loadHistory(): string[] {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(historyKey) ?? '[]');
    return Array.isArray(stored) ? stored.filter(item => typeof item === 'string').slice(-historyLimit) : [];
  } catch {
    return [];
  }
}

async function loadStyles() {
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = stylesheetUrl;
  await new Promise<void>((resolve, reject) => {
    stylesheet.addEventListener('load', () => resolve(), { once: true });
    stylesheet.addEventListener('error', () => {
      stylesheet.remove();
      reject(new Error('Unable to load terminal styles.'));
    }, { once: true });
    document.head.append(stylesheet);
  });
}

export async function createTerminal(dialog: HTMLDialogElement, launcher: HTMLButtonElement) {
  await loadStyles();
  // Place the modeless window above the backdrop and the fixed header's stacking context.
  document.body.append(dialog);
  const root = document.documentElement;
  const takeoverStatus = document.querySelector<HTMLElement>('.zakos-status');
  const screen = dialog.querySelector<HTMLElement>('.terminal-screen')!;
  const log = dialog.querySelector<HTMLElement>('.terminal-log')!;
  const form = dialog.querySelector('form')!;
  const input = dialog.querySelector('input')!;
  const entry = dialog.querySelector<HTMLElement>('.terminal-entry')!;
  const prompt = dialog.querySelector<HTMLElement>('.terminal-prompt')!;
  const suggestions = dialog.querySelector<HTMLElement>('.terminal-suggestions')!;
  const minimizeButton = dialog.querySelector<HTMLButtonElement>('[data-terminal-action="minimize"]')!;
  const maximize = dialog.querySelector<HTMLButtonElement>('[data-terminal-action="maximize"]')!;
  const copyStatus = dialog.querySelector<HTMLElement>('[data-terminal-copy-status]')!;
  const copy = dialog.querySelector<HTMLButtonElement>('[data-terminal-action="copy"]')!;
  const mobile = window.matchMedia('(max-width: 46rem)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const history = loadHistory();
  const initialPrompt = prompt.textContent?.trim() ?? '';
  let directory = '~';
  let opener: HTMLElement = launcher;
  let historyIndex = history.length;
  let draft = '';
  let lastCompletion = '';
  let matrix: { interval: number; timeout: number; frame: HTMLElement } | undefined;
  let copyFeedback: number | undefined;
  let bounds: { x: number; y: number; width: number; height: number } | undefined;
  let resetOnOpen = false;
  let caretFrame = 0;
  let composing = false;

  function scrollToLatest() {
    screen.scrollTop = screen.scrollHeight;
  }

  function isAtLatest() {
    return screen.scrollHeight - screen.scrollTop - screen.clientHeight <= 1;
  }

  function setTakeover(active: boolean, scrollPosition: number) {
    root.classList.toggle('zakos-active', active);
    if (takeoverStatus) takeoverStatus.hidden = !active;
    window.scrollTo({ top: scrollPosition, behavior: 'instant' });
  }

  function queueCaretUpdate() {
    if (caretFrame) return;
    caretFrame = window.requestAnimationFrame(() => {
      caretFrame = 0;
      const start = input.selectionStart;
      // Keep the native caret for text composition, selections and variable-width glyphs.
      const useBlock = document.activeElement === input && !composing && start !== null &&
        start === input.selectionEnd && /^[\x20-\x7e]*$/.test(input.value);
      entry.toggleAttribute('data-block-caret', useBlock);
      if (useBlock) {
        entry.style.setProperty('--caret-column', String(start));
        entry.style.setProperty('--caret-scroll', input.scrollLeft + 'px');
      }
    });
  }

  function write(text: string, kind = 'output') {
    const line = document.createElement('pre');
    line.className = 'terminal-line terminal-line-' + kind;
    line.textContent = text;
    log.append(line);
    scrollToLatest();
    return line;
  }

  function resetCompletion() {
    lastCompletion = '';
    suggestions.textContent = '';
  }

  function stopMatrix() {
    if (!matrix) return;
    window.clearInterval(matrix.interval);
    window.clearTimeout(matrix.timeout);
    matrix.frame.remove();
    matrix = undefined;
  }

  function startMatrix() {
    stopMatrix();
    if (reducedMotion.matches) {
      write('0 1 Z 0 1 K 0 1\n1 0 1 A 0 1 0 1\n0 1 0 1 O 0 S 0');
      return;
    }
    write('Matrix mode. Press any key to stop.');
    const frame = write('', 'matrix');
    frame.setAttribute('aria-hidden', 'true');
    const characters = '01ZAKOS+.: ';
    const columns = log.clientWidth < 400 ? 24 : 48;
    const draw = () => {
      frame.textContent = Array.from({ length: 5 }, () =>
        Array.from({ length: columns }, () => characters[Math.floor(Math.random() * characters.length)]).join(''),
      ).join('\n');
      scrollToLatest();
    };
    matrix = {
      frame,
      interval: window.setInterval(draw, 120),
      timeout: window.setTimeout(stopMatrix, 2400),
    };
    draw();
  }

  function setMaximized(value: boolean) {
    const followPrompt = isAtLatest();
    dialog.classList.toggle('terminal-maximized', value);
    maximize.setAttribute('aria-pressed', String(value));
    if (followPrompt) scrollToLatest();
  }

  function updateVisualViewport() {
    const viewport = window.visualViewport;
    if (!dialog.open || !mobile.matches || !viewport) return;
    dialog.style.setProperty('--terminal-viewport-top', viewport.offsetTop + 'px');
    dialog.style.setProperty('--terminal-viewport-height', viewport.height + 'px');
    if (document.activeElement === input) scrollToLatest();
  }

  function showDialog() {
    if (mobile.matches) {
      dialog.showModal();
      document.documentElement.classList.add('terminal-modal');
      updateVisualViewport();
    } else {
      dialog.show();
    }
  }

  function open() {
    if (!dialog.open) {
      const scrollPosition = window.scrollY;
      const active = document.activeElement;
      opener = active instanceof HTMLElement && active !== document.body ? active : launcher;
      if (resetOnOpen) {
        bounds = undefined;
        dialog.classList.remove('terminal-positioned');
        for (const property of ['x', 'y', 'width', 'height']) {
          dialog.style.removeProperty('--terminal-' + property);
        }
        setMaximized(false);
        resetOnOpen = false;
      }
      showDialog();
      setTakeover(true, scrollPosition);
      launcher.setAttribute('aria-expanded', 'true');
    }
    input.focus({ preventScroll: true });
    scrollToLatest();
  }

  function hide({ minimize = false, restoreFocus = true } = {}) {
    const scrollPosition = window.scrollY;
    stopMatrix();
    resetCompletion();
    dialog.close();
    root.classList.remove('terminal-modal');
    setTakeover(false, scrollPosition);
    launcher.setAttribute('aria-expanded', 'false');
    resetOnOpen = !minimize;
    if (restoreFocus) {
      opener.focus({ preventScroll: true });
      if (document.activeElement !== opener) launcher.focus({ preventScroll: true });
    }
  }

  function navigate(anchor: string, destination: string) {
    directory = destination;
    prompt.textContent = directory === '~' ? initialPrompt : initialPrompt.replace('~$', '~/' + directory + '$');
    hide({ minimize: true, restoreFocus: false });
    const target = document.getElementById(anchor);
    if (!target) return;
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    document.querySelector<HTMLAnchorElement>('[data-track-sections] a[href="#' + anchor + '"]')?.click();
    if (window.location.hash === '#' + anchor) target.scrollIntoView();
  }

  const commands = createCommands({
    write,
    clear: () => { log.replaceChildren(); },
    close: () => hide(),
    navigate,
    directory: () => directory,
    history: () => history,
    matrix: startMatrix,
  });

  function completeCommand(event: KeyboardEvent) {
    const prefix = input.value.trimStart().toLowerCase().replace(/\s+/g, ' ');
    if (!prefix || commands.completions.includes(prefix) || lastCompletion === prefix) {
      resetCompletion();
      return;
    }
    const matches = commands.completions.filter(command => command.startsWith(prefix));
    if (!matches.length) return;

    event.preventDefault();
    if (matches.length === 1) {
      input.value = matches[0];
      resetCompletion();
      return;
    }

    let common = matches[0];
    while (!matches.every(command => command.startsWith(common))) common = common.slice(0, -1);
    input.value = common;
    lastCompletion = common;
    suggestions.textContent = 'Matches: ' + matches.join(' · ');
    scrollToLatest();
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const value = input.value.trim();
    input.value = '';
    resetCompletion();
    if (!value) return;

    stopMatrix();
    history.push(value);
    if (history.length > historyLimit) history.shift();
    historyIndex = history.length;
    draft = '';
    try {
      sessionStorage.setItem(historyKey, JSON.stringify(history));
    } catch {
      // History remains available while the page is open.
    }
    write(prompt.textContent + ' ' + value, 'command');
    commands.execute(value.toLowerCase().replace(/\s+/g, ' '));
    if (dialog.open) {
      input.focus({ preventScroll: true });
      scrollToLatest();
      queueCaretUpdate();
    }
  });

  input.addEventListener('input', () => {
    resetCompletion();
    queueCaretUpdate();
  });
  input.addEventListener('focus', queueCaretUpdate);
  input.addEventListener('blur', () => entry.removeAttribute('data-block-caret'));
  input.addEventListener('compositionstart', () => {
    composing = true;
    entry.removeAttribute('data-block-caret');
  });
  input.addEventListener('compositionend', () => {
    composing = false;
    queueCaretUpdate();
  });
  document.addEventListener('selectionchange', () => {
    if (document.activeElement === input) queueCaretUpdate();
  });
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    queueCaretUpdate();
    if (event.key === 'Tab' && !event.shiftKey) {
      completeCommand(event);
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    resetCompletion();
    if (historyIndex === history.length) draft = input.value;
    historyIndex = Math.max(0, Math.min(history.length, historyIndex + (event.key === 'ArrowUp' ? -1 : 1)));
    input.value = history[historyIndex] ?? draft;
    input.setSelectionRange(input.value.length, input.value.length);
  });

  dialog.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      hide();
    } else if (matrix) {
      event.preventDefault();
      event.stopPropagation();
      stopMatrix();
    } else if (event.ctrlKey && !event.altKey && !event.metaKey && event.key.toLowerCase() === 'l') {
      event.preventDefault();
      log.replaceChildren();
      resetCompletion();
      input.focus({ preventScroll: true });
    }
  }, { capture: true });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    hide();
  });

  document.addEventListener('keydown', event => {
    if (!dialog.open || event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
    event.preventDefault();
    hide({ restoreFocus: false });
  });

  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || event.defaultPrevented || !mobile.matches) return;
    const boundary = event.shiftKey ? minimizeButton : input;
    if (document.activeElement === boundary) {
      event.preventDefault();
      (event.shiftKey ? input : minimizeButton).focus({ preventScroll: true });
    }
  });

  dialog.querySelector('[data-terminal-action="close"]')!.addEventListener('click', () => hide());
  minimizeButton.addEventListener('click', () => hide({ minimize: true }));
  maximize.addEventListener('click', () => setMaximized(!dialog.classList.contains('terminal-maximized')));
  copy.addEventListener('click', async () => {
    const active = document.activeElement;
    let label: string;
    try {
      const lines = Array.from(log.querySelectorAll('.terminal-line:not([aria-hidden="true"])'), line => line.textContent);
      await navigator.clipboard.writeText(lines.join('\n'));
      label = 'Output copied';
    } catch {
      if (!dialog.open || document.activeElement !== active) return;
      log.focus({ preventScroll: true });
      const range = document.createRange();
      range.selectNodeContents(log);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      label = 'Output selected. Use your usual copy shortcut.';
    }
    copyStatus.textContent = label;
    copy.textContent = label.startsWith('Output copied') ? 'Copied' : 'Copy output';
    window.clearTimeout(copyFeedback);
    copyFeedback = window.setTimeout(() => {
      copy.textContent = 'Copy output';
      copyStatus.textContent = '';
    }, 1800);
  });

  function applyBounds(next: DOMRect | NonNullable<typeof bounds>) {
    const inset = 12;
    const availableWidth = window.innerWidth - inset * 2;
    const availableHeight = window.innerHeight - inset * 2;
    const width = Math.min(availableWidth, Math.max(400, next.width));
    const height = Math.min(availableHeight, Math.max(260, next.height));
    bounds = {
      x: Math.max(inset, Math.min(next.x, window.innerWidth - width - inset)),
      y: Math.max(inset, Math.min(next.y, window.innerHeight - height - inset)),
      width,
      height,
    };
    dialog.classList.add('terminal-positioned');
    for (const [key, value] of Object.entries(bounds)) dialog.style.setProperty('--terminal-' + key, value + 'px');
  }

  function enablePointerControl(handle: Element, resize: boolean) {
    handle.addEventListener('pointerdown', rawEvent => {
      const event = rawEvent as PointerEvent;
      if (event.button !== 0 || event.pointerType !== 'mouse' || mobile.matches ||
          dialog.classList.contains('terminal-maximized') || (event.target as Element).closest('button')) return;
      event.preventDefault();
      const rect = dialog.getBoundingClientRect();
      const followPrompt = resize && isAtLatest();
      handle.setPointerCapture(event.pointerId);
      const move = (rawMove: Event) => {
        const moveEvent = rawMove as PointerEvent;
        const dx = moveEvent.clientX - event.clientX;
        const dy = moveEvent.clientY - event.clientY;
        applyBounds(resize
          ? { x: rect.x, y: rect.y, width: Math.min(rect.width + dx, innerWidth - rect.x - 12), height: Math.min(rect.height + dy, innerHeight - rect.y - 12) }
          : { x: rect.x + dx, y: rect.y + dy, width: rect.width, height: rect.height });
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('lostpointercapture', () => {
        handle.removeEventListener('pointermove', move);
        if (followPrompt) scrollToLatest();
      }, { once: true });
    });
  }

  enablePointerControl(dialog.querySelector('.terminal-titlebar')!, false);
  enablePointerControl(dialog.querySelector('.terminal-resize')!, true);
  window.addEventListener('resize', () => { if (bounds && !mobile.matches) applyBounds(bounds); });
  window.visualViewport?.addEventListener('resize', updateVisualViewport);
  window.visualViewport?.addEventListener('scroll', updateVisualViewport);
  mobile.addEventListener('change', () => {
    if (!dialog.open) return;
    dialog.close();
    document.documentElement.classList.remove('terminal-modal');
    showDialog();
    input.focus({ preventScroll: true });
    scrollToLatest();
  });
  reducedMotion.addEventListener('change', event => { if (event.matches) stopMatrix(); });
  window.addEventListener('pagehide', () => {
    if (dialog.open) hide({ restoreFocus: false });
  });

  write(welcome, 'welcome');
  return { open };
}
