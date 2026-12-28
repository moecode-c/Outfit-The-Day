// Drives the installed app on the connected Android device or emulator, with nothing but adb.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const APP = process.env.APP_ID ?? 'com.outfittheday.app';
export const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../artifacts');
const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT;
const ADB = sdk ? path.join(sdk, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb') : 'adb';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const adb = (...args) => execFileSync(ADB, args, { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'pipe'] });
export const sh = (cmd) => adb('shell', cmd);

const unescape = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** Everything on screen: id (testID), text (visible or spoken), position. Empty while the screen is still moving. */
export function screen() {
  let xml = '';
  try {
    xml = adb('exec-out', 'uiautomator dump /dev/tty');
  } catch {
    return [];
  }
  return [...xml.matchAll(/<node ([^>]*?)\/?>/g)].map(([, a]) => {
    const get = (k) => unescape(new RegExp(`(?:^| )${k}="([^"]*)"`).exec(a)?.[1] ?? '');
    const [x1, y1, x2, y2] = get('bounds').match(/\d+/g)?.map(Number) ?? [0, 0, 0, 0];
    return { id: get('resource-id'), text: get('text') || get('content-desc'), enabled: get('enabled') === 'true', focused: get('focused') === 'true', x: (x1 + x2) >> 1, y: (y1 + y2) >> 1, x1, x2, h: y2 - y1 };
  });
}

/** `what` is a testID, or a RegExp for text. */
const match = (what) => (n) => (what instanceof RegExp ? what.test(n.text) : n.id === what) && n.h > 0;
export const all = (what) => screen().filter(match(what));

export async function see(what, { timeout = 15_000, scroll = false } = {}) {
  const end = Date.now() + timeout;
  for (;;) {
    const found = all(what)[0];
    if (found) return found;
    if (Date.now() > end) throw new Error(`Not on screen: ${what}`);
    if (scroll) await swipe();
    else await sleep(300);
  }
}
export async function tap(what, opts) {
  const n = await see(what, opts);
  sh(`input tap ${n.x} ${n.y}`);
  await sleep(500);
  return n;
}
export async function gone(what, timeout = 15_000) {
  const end = Date.now() + timeout;
  while (all(what).length) {
    if (Date.now() > end) throw new Error(`Still on screen: ${what}`);
    await sleep(300);
  }
}
export async function swipe(from = 0.7, to = 0.35) {
  const [w, h] = sh('wm size').match(/\d+x\d+/g).pop().split('x').map(Number);
  sh(`input swipe ${w >> 1} ${Math.round(h * from)} ${w >> 1} ${Math.round(h * to)} 250`);
  await sleep(500);
}
export async function type(id, text) {
  await tap(id);
  sh(`input text '${text.replace(/ /g, '%s')}'`);
  await sleep(250);
}
export async function hideKeyboard() {
  if (/mInputShown=true/.test(sh('dumpsys input_method'))) {
    sh('input keyevent 4');
    await sleep(500);
  }
}
/** Opens an address inside the app, the way a link in an email does. */
export function open(p) {
  sh(`am start -W -a android.intent.action.VIEW -d 'otd://${p}' ${APP}`);
}
export const stop = () => sh(`am force-stop ${APP}`);
export const launch = () => sh(`am start -W -n ${APP}/.MainActivity`);

export function capture(name) {
  fs.mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, `${name.replace(/[^\w-]+/g, '-').slice(0, 80)}`);
  fs.writeFileSync(`${file}.png`, execFileSync(ADB, ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 27 }));
  return file;
}
/** Puts a picture in the phone's photo library. */
export function addPhoto(file) {
  adb('push', file, '/sdcard/Pictures/otd-proof.png');
  sh('content call --uri content://media --method scan_volume --arg external_primary');
}
/** Crashes and JavaScript errors since the last call. */
export function problems() {
  const log = adb('logcat', '-d', '-v', 'brief', 'AndroidRuntime:E', 'ReactNativeJS:W', '*:S');
  adb('logcat', '-c');
  return log.split('\n').filter((l) => /^[EWF]\//.test(l));
}
