import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '..', 'src');

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);

    return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : [];
  });

// one client import of the dictionary put every language into every page's javascript
describe('the message files stay on the server', () => {
  it('are imported by no client component', () => {
    const offenders = files(SRC)
      .filter((path) => /^['"]use client['"]/.test(readFileSync(path, 'utf8').trimStart()))
      .filter((path) => /@\/i18n\/dictionary|messages\/\w+\.json/.test(readFileSync(path, 'utf8')))
      .map((path) => relative(SRC, path));

    expect(offenders).toEqual([]);
  });
});
