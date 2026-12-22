import { doc, getDocFromServer } from 'firebase/firestore';
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { db } from '../firebase';
import { validateRelease } from './policy';

function timeout(promise) {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => {
    timer = setTimeout(() => reject(Error('Update check timed out')), 10000);
  })]).finally(() => clearTimeout(timer));
}

// This mirror is published only after the GitHub binary has been verified.
// It can offer optional updates but cannot enforce a minimum version.
async function mirror() {
  const url = 'https://chill-music-ucps.vercel.app/android-update.json';
  const res = Capacitor.isNativePlatform()
    ? await CapacitorHttp.get({ url, connectTimeout: 8000, readTimeout: 8000,
        headers: { 'Cache-Control': 'no-cache' } })
    : await fetch('/android-update.json', { cache: 'no-store' });
  if (res.status !== 200) throw Error('Unavailable');
  const data = validateRelease(res.json ? await res.json() : res.data);
  return { ...data, forceUpdate: false };
}

export async function latestRelease() {
  if (navigator.onLine === false) throw Error('Offline');
  let snapshot;
  try {
    snapshot = await timeout(getDocFromServer(doc(db, 'app_config', 'android')));
  } catch {
    return timeout(mirror());
  }
  if (!snapshot.exists()) return timeout(mirror());
  return validateRelease(snapshot.data());
}
