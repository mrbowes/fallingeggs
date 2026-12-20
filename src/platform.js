// Which version of the game is running: the web build (GitHub Pages) or the iOS / Android app.
// The same code ships to both; anything app-only or web-only is switched here.
import { Capacitor } from '@capacitor/core';

export const isNative = Capacitor.isNativePlatform();
export const platform = Capacitor.getPlatform(); // 'web' | 'ios' | 'android'

// Store pages, filled in once the apps are live. The web version shows a link for each one that is set.
export const STORE_LINKS = {
  ios: '',      // e.g. https://apps.apple.com/app/id0000000000
  android: '',  // e.g. https://play.google.com/store/apps/details?id=com.weirdarcadegames.fallingeggs
};

export async function initPlatform(audio) {
  if (!isNative) { showStoreLinks(); return; }
  document.documentElement.classList.add('native', `native-${platform}`);
  const [{ Haptics, ImpactStyle, NotificationType }, { StatusBar }, { SplashScreen }, { App }] = await Promise.all([
    import('@capacitor/haptics'), import('@capacitor/status-bar'), import('@capacitor/splash-screen'), import('@capacitor/app'),
  ]);
  StatusBar.hide().catch(() => {});
  SplashScreen.hide().catch(() => {});

  // Haptics ride along with the matching sounds, so they work whether or not sound is on.
  const buzz = (p) => p.catch(() => {});
  const wrap = (name, fn) => {
    const orig = audio[name]?.bind(audio);
    if (!orig) return;
    audio[name] = (...args) => { try { fn(...args); } catch { /* ignore */ } return orig(...args); };
  };
  wrap('knock', (intensity) => { if (intensity > 0.35) buzz(Haptics.impact({ style: intensity > 0.75 ? ImpactStyle.Heavy : ImpactStyle.Medium })); });
  wrap('crack', () => buzz(Haptics.impact({ style: ImpactStyle.Heavy })));
  wrap('splat', () => buzz(Haptics.notification({ type: NotificationType.Error })));
  wrap('hop', () => buzz(Haptics.impact({ style: ImpactStyle.Light })));
  wrap('wallHit', (kind, broke) => { if (broke) buzz(Haptics.impact({ style: ImpactStyle.Medium })); });
  wrap('goal', () => buzz(Haptics.notification({ type: NotificationType.Success })));
  wrap('hatch', () => buzz(Haptics.notification({ type: NotificationType.Success })));

  // Go quiet when the app is sent to the background.
  App.addListener('appStateChange', ({ isActive }) => {
    if (!audio.ctx) return;
    if (isActive) audio.ctx.resume().catch(() => {}); else audio.ctx.suspend().catch(() => {});
  });
}

function showStoreLinks() {
  const box = document.getElementById('store-links');
  if (!box) return;
  let any = false;
  for (const [key, url] of Object.entries(STORE_LINKS)) {
    const a = document.getElementById(`link-${key}`);
    if (a && url) { a.href = url; a.classList.remove('hidden'); any = true; }
  }
  box.classList.toggle('hidden', !any);
}
