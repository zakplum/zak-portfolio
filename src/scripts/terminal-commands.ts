interface TerminalActions {
  write: (text: string) => void;
  clear: () => void;
  close: () => void;
  navigate: (anchor: string, directory: string) => void;
  directory: () => string;
  history: () => readonly string[];
  matrix: () => void;
}

const directories = [
  { name: '~', anchor: 'index' },
  { name: 'projects', anchor: 'work' },
  { name: 'about', anchor: 'about' },
  { name: 'cv', anchor: 'cv' },
  { name: 'contact', anchor: 'contact' },
];

const projectAliases = new Map([
  ['radar', 'radar'],
  ['indy', 'indy'],
  ['darkmatter', 'cosmos'],
  ['fairplay', 'fair-play'],
]);

function text(node: Element | null | undefined) {
  return node?.textContent?.trim().replace(/\s+/g, ' ') ?? '';
}

function siteText(selector: string) {
  return text(document.querySelector(selector));
}

function listText(selector: string) {
  return Array.from(document.querySelectorAll(selector), text);
}

function sectionEntries(selector: string) {
  return Array.from(document.querySelectorAll(selector), entry =>
    Array.from(entry.children)
      .flatMap(child => child.matches('p') ? [text(child)] : Array.from(child.children, text))
      .filter(Boolean)
      .join('\n'),
  ).join('\n\n');
}

function formatColumns(rows: string[][]) {
  const width = Math.max(...rows.map(([label]) => label.length));
  return rows.map(([label, value]) => label.padEnd(width) + '  ' + value).join('\n');
}

export function createCommands(actions: TerminalActions) {
  const { write } = actions;
  const projects = Array.from(document.querySelectorAll<HTMLElement>('.case-study-list > article'));
  const projectTitles = () => projects.map(project => text(project.querySelector('h3'))).join('\n');
  const email = () => siteText('#contact a[href^="mailto:"]');
  const host = () => new URL(document.querySelector<HTMLLinkElement>('link[rel="canonical"]')!.href).hostname;
  const theme = () => document.documentElement.dataset.theme ?? 'light';
  const commands = new Map<string, { description?: string; run: () => void }>();

  function add(name: string, description: string | undefined, run: () => void) {
    commands.set(name, { description, run });
  }

  function openProfile(profile: string) {
    const link = Array.from(document.querySelectorAll<HTMLAnchorElement>('#contact .portfolio-contact-links a'))
      .find(anchor => text(anchor).toLowerCase() === profile);
    if (link) {
      window.open(link.href, '_blank', 'noopener,noreferrer');
      write(link.href);
    }
  }

  add('help', 'Show available commands', () => {
    write(formatColumns(Array.from(commands).flatMap(([name, { description }]) =>
      description ? [[name, description]] : [],
    )));
  });
  add('whoami', 'Read my professional introduction', () => {
    write(siteText('#portfolio-name') + '\n' + siteText('.portfolio-hero-content > p'));
  });
  add('ls', 'List portfolio sections and projects', () => {
    write('Sections\n' + directories.map(({ name }) => name).join('  ') + '\n\nProjects\n' + projectTitles());
  });
  add('pwd', 'Show the current virtual directory', () => {
    const directory = actions.directory();
    write('/home/visitor' + (directory === '~' ? '' : '/' + directory));
  });
  add('about', 'Read the About section', () => {
    const heading = document.querySelector<HTMLElement>('#about h2')?.innerText.replace(/\s+/g, ' ');
    write([heading, ...listText('.portfolio-about-copy p')].filter(Boolean).join('\n\n'));
  });
  add('projects', 'List portfolio projects', () => write(projectTitles()));
  add('skills', 'Show technical skills', () => {
    write(Array.from(document.querySelectorAll('.cv-skills > div'), skill =>
      text(skill.querySelector('dt')) + '\n' + text(skill.querySelector('dd')),
    ).join('\n\n'));
  });
  add('education', 'Show academic qualifications', () => write(sectionEntries('.cv-group:has(#education) .cv-entry')));
  add('experience', 'Show professional experience', () => {
    write([
      siteText('#work-experience-employer'),
      siteText('.cv-employer-summary'),
      sectionEntries('.cv-group:has(#work-experience) .cv-entry'),
    ].filter(Boolean).join('\n\n'));
  });
  add('contact', 'Show email and social profiles', () => {
    const profiles = Array.from(document.querySelectorAll<HTMLAnchorElement>('#contact .portfolio-contact-links a'));
    write(['Email: ' + email(), ...profiles.map(link => text(link) + ': ' + link.href)].join('\n'));
  });

  for (const [alias, slug] of projectAliases) {
    const project = projects.find(card => card.id === 'project-' + slug);
    const title = text(project?.querySelector('h3'));
    add('cat ' + alias, 'Read the ' + title + ' summary', () => {
      write(title + '\n\n' + (project?.dataset.projectSummary ?? 'Summary unavailable.'));
    });
  }

  for (const { name, anchor } of directories) {
    add('cd ' + name, name === '~' ? 'Return to the homepage introduction' : 'Go to the ' + name + ' section', () => {
      actions.navigate(anchor, name);
    });
  }

  add('download cv', 'Download my CV as a PDF', () => {
    document.querySelector<HTMLAnchorElement>('#cv a[download]')?.click();
    write('Downloading CV.');
  });
  add('github', 'Open GitHub in a new tab', () => openProfile('github'));
  add('linkedin', 'Open LinkedIn in a new tab', () => openProfile('linkedin'));

  for (const mode of ['dark', 'light']) {
    add('theme ' + mode, 'Set the website theme to ' + mode, () => {
      document.documentElement.dispatchEvent(new CustomEvent('portfolio:set-theme', { detail: mode }));
      write('Website theme: ' + theme());
    });
  }

  add('date', 'Show the current date and time', () => {
    write(new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'long' }).format(new Date()));
  });
  add('neofetch', 'Show portfolio system information', () => {
    const logo = [
      '+---------+',
      '| ######  |',
      '|     /   |',
      '|   /     |',
      '|  ###### |',
      '+---------+',
    ];
    const rows = [
      ['OS', 'ZakOS'],
      ['Host', host()],
      ['Framework', 'Astro'],
      ['Shell', 'Portfolio CLI'],
      ['Theme', theme()],
      ['Projects', String(projects.length)],
      ['Location', siteText('.portfolio-hero-meta span:last-child')],
      ['Status', siteText('.portfolio-status')],
      ['Curiosity', 'Unlimited'],
    ];
    write(logo.join('\n') + '\n\n' + rows.map(([key, value]) => key + ': ' + value).join('\n'));
  });
  add('history', 'Show the commands entered this session', () => {
    write(actions.history().map((command, index) => (index + 1) + '  ' + command).join('\n'));
  });
  add('clear', 'Clear the terminal output', actions.clear);
  add('exit', 'Close the terminal', actions.close);

  add('sudo hire me', undefined, () => {
    write('Checking permissions...\nPermission granted.\n\nExcellent decision.\nContact: ' + email());
  });
  add('coffee', undefined, () => write('Error: Coffee not found.\nDeveloper productivity may be affected.'));
  add('42', undefined, () => write('The answer to life, the universe,\nand everything.'));
  add('matrix', undefined, actions.matrix);
  add('darkmatter', undefined, () => {
    const halo = ['     .   *    .', '   .  .---.  .', '    .(  *  ).', '   *  `---\'   .', '      .   *'];
    const dissertation = siteText('#education + div .cv-focus p');
    write(halo.join('\n') + '\n\nMSc dissertation\n' + dissertation);
  });
  add('sudo', undefined, () => write('Nice try, visitor.\nYou do not have root privileges.'));
  add('hello', undefined, () => write("Hello, world.\nGlad you're here."));

  const completions = Array.from(commands).flatMap(([name, { description }]) => description ? [name] : []);
  return {
    completions,
    execute(command: string) {
      const entry = commands.get(command);
      if (entry) entry.run();
      else write('Command not found: ' + command + ". Type 'help' for available commands.");
    },
  };
}
