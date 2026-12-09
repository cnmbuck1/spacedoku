// Every native plugin the web code calls must exist in the iOS app and be registered on the bridge the app actually
// shows. Builds up to 22 shipped with SceneDelegate creating a plain CAPBridgeViewController, so the app's own
// GameCenter and Store plugins were never registered ("plugin is not implemented on ios").
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const swiftDir = 'ios/App/App';
const swift = readdirSync(join(root, swiftDir)).filter((f) => f.endsWith('.swift')).map((f) => read(`${swiftDir}/${f}`));

function tsFiles(dir: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? tsFiles(`${dir}/${e.name}`) : e.name.endsWith('.ts') ? [`${dir}/${e.name}`] : []);
}

const appPlugins = [...new Set(tsFiles('src').flatMap((f) => [...read(f).matchAll(/registerPlugin(?:<[^>]*>)?\(\s*'([A-Za-z]+)'/g)].map((m) => m[1])))];

describe('native plugins', () => {
  it('the web code registers the app plugins', () => {
    expect(appPlugins).toEqual(expect.arrayContaining(['GameCenter', 'Store']));
  });

  for (const name of appPlugins) {
    it(`${name}: a Swift class with jsName "${name}" is registered in MainViewController`, () => {
      const src = swift.find((s) => s.includes(`jsName = "${name}"`));
      expect(src, `no Swift plugin with jsName "${name}" in ${swiftDir}`).toBeTruthy();
      const cls = /public class (\w+)\s*:/.exec(src!)?.[1];
      expect(read(`${swiftDir}/MainViewController.swift`)).toContain(`registerPluginInstance(${cls}())`);
    });
  }

  it('the app shows MainViewController (the bridge with those plugins)', () => {
    const scene = read(`${swiftDir}/SceneDelegate.swift`);
    expect(scene).toMatch(/rootViewController\s*=\s*MainViewController\(\)/);
    expect(scene).not.toMatch(/rootViewController\s*=\s*CAPBridgeViewController\(\)/);
  });

  it('every Capacitor plugin package is linked into the iOS app', () => {
    const deps = Object.keys(JSON.parse(read('package.json')).dependencies)
      .filter((d) => /^@capacitor(-community|-firebase)?\//.test(d) && !['@capacitor/core', '@capacitor/ios'].includes(d));
    const pkg = read('ios/App/CapApp-SPM/Package.swift');
    // SPM names are PascalCase (CapacitorFirebaseAnalytics, CapacitorCommunityAdmob): compare letters only.
    const names = [...pkg.matchAll(/\.package\(name:\s*"([^"]+)"/g)].map((m) => m[1].toLowerCase());
    for (const d of deps) {
      const pj = JSON.parse(read(`node_modules/${d}/package.json`));
      if (!pj.capacitor?.ios) continue;
      const want = d.replace(/[^a-z0-9]/gi, '').toLowerCase();
      expect(names, `${d} missing from CapApp-SPM/Package.swift (run npx cap sync ios)`).toContain(want);
    }
  });
});
