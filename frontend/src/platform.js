export function detectPlatform({ userAgentData, platform = '', userAgent = '', maxTouchPoints = 0 }) {
  const hint = userAgentData?.platform || ''
  if (/iPad/i.test(userAgent) || (/Mac/i.test(platform || userAgent) && maxTouchPoints > 1)) return 'iPad'
  if (/iPhone|iPod/i.test(userAgent) || /^iOS$/i.test(hint)) return 'iPhone'
  if (/Windows Phone|CrOS|Tizen|SmartTV|KaiOS/i.test(userAgent)) return null
  if (hint && !/^unknown$/i.test(hint)) {
    return ['Android', 'Windows', 'macOS', 'Linux'].find(os => os.toLowerCase() === hint.toLowerCase()) || null
  }
  const identity = userAgent + ' ' + platform
  if (/Android/i.test(identity)) return 'Android'
  if (/Windows|Win32|Win64/i.test(identity)) return 'Windows'
  if (/Macintosh|MacIntel|Mac OS X/i.test(identity)) return 'macOS'
  if (/Linux/i.test(identity)) return 'Linux'
  return null
}

export function mobileEntry(os, { native, standalone, continued }) {
  if (native || standalone || continued) return null
  return ['Android', 'iPhone', 'iPad'].includes(os) ? os : null
}

export function instructions(os, agent = '') {
  if (os === 'iPad' || os === 'iPhone') {
    return 'Open ChillMusic in Safari. Tap Share, then Add to Home Screen. Turn on Open as Web App if shown, then tap Add.'
  }
  if (os === 'Android') {
    return 'Download the APK and open it from Downloads. If Android asks, allow this browser to install apps, then tap Install and Open. You can turn that permission off again afterward.'
  }
  if (os === 'macOS' && !/Chrome|Edg\//i.test(agent)) {
    return 'In Safari, choose File → Add to Dock, then click Add. If unavailable, try Chrome’s install icon in the address bar.'
  }
  if (/Edg\//i.test(agent)) return 'In Edge, open the … menu, choose Apps, then Install this site as an app.'
  return 'In Chrome, select the install icon in the address bar, then Install. If the icon is missing, check the browser menu for Install ChillMusic.'
}
