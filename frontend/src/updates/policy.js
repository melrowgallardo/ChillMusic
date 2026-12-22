export const releaseRoot = 'https://github.com/melrowgallardo/ChillMusic/releases/download/v';
export const interval = 6 * 60 * 60 * 1000;
const positive = n => Number.isSafeInteger(n) && n > 0 && n <= 2100000000;

export function validateRelease(data) {
  const v = data?.latestVersion;
  if (typeof v !== 'string' || !/^\d+\.\d+\.\d+$/.test(v) ||
      data.downloadUrl !== releaseRoot + v + '/ChillMusic-' + v + '.apk' ||
      !positive(data.latestVersionCode) || !positive(data.minimumSupportedVersionCode) ||
      data.minimumSupportedVersionCode > data.latestVersionCode ||
      !positive(data.apkSize) || data.apkSize > 268435456 ||
      !/^[a-f0-9]{64}$/.test(data.apkSha256) ||
      !positive(data.minSdk ?? 24) || !Number.isFinite(Date.parse(data.releaseDate)) ||
      !Array.isArray(data.releaseNotes) || !data.releaseNotes.length || data.releaseNotes.length > 12 ||
      data.releaseNotes.some(note => typeof note !== 'string' || !note.trim() || note.length > 350) ||
      typeof data.updateEnabled !== 'boolean' || typeof data.forceUpdate !== 'boolean' ||
      (data.forceUpdate && !data.requiredReason?.trim())) throw Error('Invalid Android release');
  return data;
}

export function decision(data, installed, dismissedUntil = 0, manual = false, now = Date.now()) {
  validateRelease(data);
  if (!data.updateEnabled) return 'disabled';
  if (installed.code >= data.latestVersionCode) return 'latest';
  if (installed.sdk < (data.minSdk ?? 24)) return 'incompatible';
  if (data.forceUpdate && installed.code < data.minimumSupportedVersionCode) return 'required';
  return !manual && now < dismissedUntil ? 'later' : 'optional';
}
