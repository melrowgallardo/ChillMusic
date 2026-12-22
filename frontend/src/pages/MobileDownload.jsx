import React from 'react';
import { Box, Button, Paper, Typography } from '@mui/material';
import Download from '@mui/icons-material/Download';
import IosShare from '@mui/icons-material/IosShare';
import { instructions } from '../platform';
import bundled from '../android-release.json';
import { latestRelease } from '../updates/source';

export default function MobileDownload({ os, onContinue }) {
  const android = os === 'Android';
  const [release, setRelease] = React.useState(bundled);
  React.useEffect(() => {
    if (!android) return;
    let active = true;
    latestRelease().then(data => {
      if (active && data.updateEnabled && data.latestVersionCode > bundled.versionCode) {
        setRelease({ url: data.downloadUrl, bytes: data.apkSize, version: data.latestVersion,
          minimumAndroid: data.minimumAndroid || bundled.minimumAndroid });
      }
    }).catch(() => { /* Offline or unavailable: keep the verified bundled link. */ });
    return () => { active = false; };
  }, [android]);
  return (
    <Box component="main" sx={{ minHeight: '100svh', display: 'grid', placeItems: 'center', p: 2 }}>
      <Paper className="glass-panel" sx={{ width: '100%', maxWidth: 420, p: { xs: 2.5, sm: 4 },
        textAlign: 'center', display: 'grid', gap: 2, borderRadius: 'var(--radius-lg)' }}>
        <Box component="img" src="/logo.png" alt="" sx={{ width: 72, mx: 'auto', borderRadius: '50%' }} />
        <Typography component="h1" variant="h4" sx={{ fontFamily: 'var(--font-heading)', fontWeight: 800 }}>
          ChillMusic
        </Typography>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>Your music. Anywhere.</Typography>
        <Typography color="text.secondary">
          {android ? 'Enjoy your favorite music and playlists on Android.' : 'Install the ChillMusic web app on your ' + os + ' using Safari.'}
        </Typography>
        {android ? (
          <>
            <Button variant="contained" href={release.url} download startIcon={<Download />}
              sx={{ py: 2, fontWeight: 700, fontSize: '1rem', textTransform: 'none', borderRadius: 'var(--radius-md)' }}>
              Download for Android (.APK)
            </Button>
            <Typography variant="body2" color="text.secondary">
              v{release.version} · {(release.bytes / 1000000).toFixed(2)} MB · Android {release.minimumAndroid}+
            </Typography>
            <Box component="details" sx={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', p: 1.5 }}>
              <summary style={{ cursor: 'pointer' }}>How to install</summary>
              <Typography sx={{ mt: 1.5, textAlign: 'left' }}>{instructions(os)}</Typography>
            </Box>
          </>
        ) : (
          <Box sx={{ bgcolor: 'var(--bg-glass-card)', borderRadius: 'var(--radius-md)', p: 2 }}>
            <IosShare color="primary" />
            <Typography sx={{ fontWeight: 700, mb: 1 }}>Add to Home Screen</Typography>
            <Typography>{instructions(os)}</Typography>
          </Box>
        )}
        <Button onClick={onContinue} sx={{ textTransform: 'none', color: 'var(--text-primary)' }}>
          Continue using web version
        </Button>
      </Paper>
    </Box>
  );
}
