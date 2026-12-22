import React, { useState, useSyncExternalStore } from 'react';
import { Box, Button, Dialog, DialogContent, DialogTitle, Typography } from '@mui/material';
import InstallMobile from '@mui/icons-material/InstallMobile';
import InstallDesktop from '@mui/icons-material/InstallDesktop';
import { detectPlatform, instructions } from '../../platform';

const platform = detectPlatform(navigator);
const mobile = ['Android', 'iPhone', 'iPad'].includes(platform);
const native = window.Capacitor?.isNativePlatform?.() || Boolean(window.AndroidBridge);
const standalone = window.matchMedia('(display-mode: standalone), (display-mode: window-controls-overlay), (display-mode: minimal-ui)');
let installed = false;
let pendingPrompt;
const changes = new EventTarget();
const notify = () => changes.dispatchEvent(new Event('change'));
const subscribe = listener => {
  changes.addEventListener('change', listener);
  return () => changes.removeEventListener('change', listener);
};
const isInstalled = () => Boolean(native || installed || standalone.matches || navigator.standalone);

// Capture the one-use event even while auth is loading or routes are changing.
if (!native && platform) {
  standalone.addEventListener?.('change', notify);
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    pendingPrompt = event;
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    pendingPrompt = null;
    notify();
  });
  if (window.isSecureContext && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      console.warn('ChillMusic installation support is unavailable in this browser.');
    });
  }
}

export default function InstallApp({ compact = false }) {
  const hidden = useSyncExternalStore(subscribe, isInstalled);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(platform);
  if (hidden || !platform) return null;

  const label = 'Install on ' + platform;
  const showGuide = () => {
    setSelected(platform);
    setOpen(true);
  };
  const install = async () => {
    const prompt = pendingPrompt;
    if (!prompt) return showGuide();
    pendingPrompt = null;
    try {
      await prompt.prompt();
    } catch {
      showGuide();
    }
  };

  return (
    <>
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', mt: compact ? 0 : 1 }}>
        <Button
          type="button" aria-label={label} title={label} onClick={install}
          sx={{ color: 'var(--text-primary)', fontWeight: 600, textTransform: 'none',
            borderRadius: 'var(--radius-full)', minWidth: 40, minHeight: 40, gap: 1 }}
        >
          {mobile ? <InstallMobile fontSize="small" /> : <InstallDesktop fontSize="small" />}
          <Box component="span" sx={{ display: compact ? { xs: 'none', md: 'inline' } : 'inline' }}>{label}</Box>
        </Button>
        {!mobile && (
          <Button onClick={showGuide} size="small" sx={{ display: compact ? { xs: 'none', lg: 'inline-flex' } : 'inline-flex',
            color: 'var(--text-secondary)', textTransform: 'none' }}>
            Other platforms
          </Button>
        )}
      </Box>
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth aria-labelledby="install-title"
        PaperProps={{ sx: { bgcolor: 'var(--bg-surface)', color: 'var(--text-primary)', borderRadius: 'var(--radius-lg)', m: 2 } }}>
        <DialogTitle id="install-title" sx={{ fontFamily: 'var(--font-heading)', fontWeight: 700 }}>
          Install ChillMusic on {selected}
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 2 }}>
            {selected !== platform && 'Visit this site on your ' + selected + ' device. '}
            {instructions(selected, selected === platform ? navigator.userAgent : '')}
          </Typography>
          <Typography variant="body2" sx={{ color: 'var(--text-secondary)', mb: 2 }}>
            {window.isSecureContext ? 'If installation isn’t available, you can keep listening in your browser.' : 'Open this site over HTTPS to enable installation.'}
          </Typography>
          <details>
            <summary style={{ cursor: 'pointer', color: 'var(--text-secondary)' }}>Other platforms</summary>
            {['Android', 'iPhone', 'iPad', 'Windows', 'macOS', 'Linux'].map(os => (
              <Button key={os} aria-pressed={os === selected} onClick={() => setSelected(os)}
                sx={{ color: 'var(--text-primary)', textTransform: 'none', bgcolor: selected === os ? 'var(--accent-primary)' : 'transparent' }}>
                {os}
              </Button>
            ))}
          </details>
          <Button fullWidth variant="contained" onClick={() => setOpen(false)}
            sx={{ mt: 2, bgcolor: 'var(--accent-primary)', color: '#fff', borderRadius: 'var(--radius-full)', textTransform: 'none' }}>
            Continue in browser
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
