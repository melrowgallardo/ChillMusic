package com.chillmusic.app;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle state) {
        registerPlugin(AndroidUpdatePlugin.class);
        super.onCreate(state);
    }
}
