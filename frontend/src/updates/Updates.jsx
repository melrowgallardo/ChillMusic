import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Box, Button, Dialog, DialogContent, LinearProgress, Typography } from '@mui/material';
import Download from '@mui/icons-material/Download';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { decision, interval } from './policy';
import { latestRelease } from './source';

const android = Capacitor.getPlatform() === 'android';
const updater = registerPlugin('AndroidUpdate');
const Context = React.createContext(null);
const messages = {
  latest: 'You are using the latest version',
  incompatible: 'This update needs a newer Android version.',
  unavailable: 'Could not check for updates. Please try again later.',
  disabled: 'Updates are currently paused.',
  checking: 'Checking for updates…',
  later: 'Update available', optional: 'Update available', required: 'Update required',
};
const key = code => 'chillmusic.update.later.' + code;

export function UpdateSettings() {
  const state = useContext(Context);
  if (!state) return null;
  const { current, release, status, check, show } = state;
  return (
    <Box sx={{ mt: 2, textAlign: 'center' }}>
      <Typography>ChillMusic {current && 'v' + current.version + ' (build ' + current.code + ')'}</Typography>
      {release && <Typography>Latest version: v{release.latestVersion}</Typography>}
      <Typography role="status" color="text.secondary">{messages[status]}</Typography>
      <Button onClick={() => check(true)} disabled={status === 'checking'}>Check for Updates</Button>
      {['later', 'optional', 'required'].includes(status) && <Button onClick={show}>Update Now</Button>}
    </Box>
  );
}

export function Updates({ children }) {
  const [state, setState] = useState({});
  const [open, setOpen] = useState(false);
  const [percent, setPercent] = useState(null);
  const [message, setMessage] = useState('');
  const last = useRef(0);
  const busy = useRef(false);
  const dismissed = useRef(0);
  const { current, release, status } = state;
  const required = status === 'required';

  const check = useCallback(async (manual = false) => {
    if (busy.current || (!manual && Date.now() - last.current < 60000)) return;
    busy.current = true;
    last.current = Date.now();
    if (manual) setState(old => ({ ...old, status: 'checking' }));
    let installed;
    try {
      installed = await updater.info();
      const data = await latestRelease();
      let until = 0;
      try { until = Number(localStorage.getItem(key(data.latestVersionCode))); } catch { /* session only */ }
      if (dismissed.current === data.latestVersionCode) until = Infinity;
      const result = decision(data, installed, until, manual);
      setState({ current: installed, release: data, status: result });
      setMessage('');
      setOpen(result === 'optional' || result === 'required');
    } catch {
      setState({ current: installed, status: 'unavailable' });
      setOpen(false);
    } finally { busy.current = false; }
  }, []);

  useEffect(() => {
    if (!android) return;
    const resume = () => { if (!document.hidden) check(); };
    const progress = updater.addListener('progress', e => setPercent(e.percent));
    const wake = updater.addListener('resume', resume);
    const timer = setInterval(resume, interval);
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('online', resume);
    resume();
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('online', resume);
      progress.then(h => h.remove());
      wake.then(h => h.remove());
    };
  }, [check]);

  if (!android) return children;
  const later = () => {
    if (required || busy.current) return;
    dismissed.current = release.latestVersionCode;
    try { localStorage.setItem(key(release.latestVersionCode), String(Date.now() + 86400000)); } catch { /* session only */ }
    setOpen(false);
  };
  const install = async () => {
    if (busy.current) return;
    busy.current = true;
    setPercent(0);
    setMessage('');
    try {
      const result = await updater.install(release);
      setMessage(result.permission
        ? 'If you choose to allow installs from ChillMusic, return here and tap Update Now again.'
        : 'Confirm in Android to finish. If installation was cancelled, tap Update Now to retry.');
    } catch (e) {
      setMessage(e.message || 'Could not install. Please try again.');
    } finally { setPercent(null); busy.current = false; }
  };
  return (
    <Context.Provider value={{ ...state, check, show: () => setOpen(true) }}>
      {children}
      {release && current && <Dialog open={open} onClose={later} disableEscapeKeyDown={required}
        maxWidth="xs" fullWidth aria-labelledby="update-title"
        PaperProps={{ sx: { m: 2, bgcolor: 'var(--bg-surface)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)' } }}>
        <DialogContent sx={{ textAlign: 'center', p: 2.5 }}>
          <Box component="img" src="/logo.png" alt="ChillMusic" sx={{ width: 68, borderRadius: '50%' }} />
          <Typography sx={{ mt: 1, color: '#22c985', fontSize: 13, fontWeight: 600 }}>New version available</Typography>
          <Typography id="update-title" variant="h5" sx={{ my: 1, fontFamily: 'var(--font-heading)', fontWeight: 700 }}>Update Available!</Typography>
          <Typography color="text.secondary" variant="body2">{required ? release.requiredReason : 'A new version of ChillMusic is ready to download.'}</Typography>
          <Box sx={{ bgcolor: 'var(--bg-primary)', p: 2, my: 2, textAlign: 'left', borderRadius: 'var(--radius-md)' }}>
            <Box display="flex" justifyContent="space-between">Current version <b>v{current.version}</b></Box>
            <Box display="flex" justifyContent="space-between" mt={1}>Latest version <b style={{ color: '#a78bfa' }}>v{release.latestVersion}</b></Box>
            <Typography sx={{ borderTop: '1px solid var(--border-color)', pt: 1.5, mt: 2, fontWeight: 700 }}>What’s new</Typography>
            {release.releaseNotes.map((note, i) => <Box key={i} sx={{ display: 'flex', gap: 1, mt: 1, fontSize: 14 }}>
              <CheckCircleOutline sx={{ color: '#a78bfa', fontSize: 17 }} />{note}
            </Box>)}
          </Box>
          {percent !== null && <Box role="status"><LinearProgress variant="determinate" value={percent} />{percent === 100 ? 'Verifying APK…' : percent + '%'}</Box>}
          {message && <Typography role="status" variant="body2" sx={{ mb: 1 }}>{message}</Typography>}
          <Button fullWidth variant="contained" startIcon={<Download />} disabled={percent !== null} onClick={install}
            sx={{ bgcolor: 'var(--accent-primary)', fontWeight: 700, borderRadius: 2, py: 1.3, textTransform: 'none' }}>
            Update Now · {(release.apkSize / 1000000).toFixed(2)} MB
          </Button>
          {!required && <Button fullWidth variant="outlined" onClick={later} disabled={percent !== null}
            sx={{ color: 'var(--text-primary)', borderColor: 'var(--border-color)', borderRadius: 2, mt: 1, textTransform: 'none' }}>Later</Button>}
          <Typography variant="caption" display="block" mt={1.5}>Your playlists and account will be preserved.</Typography>
        </DialogContent>
      </Dialog>}
    </Context.Provider>
  );
}
