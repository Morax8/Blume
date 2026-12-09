/**
 * Blume - aplikasi deteksi penyakit kulit.
 * Entry point (AppRegistry) ada di index.js;
 * komponen ini merender root navigator.
 *
 * @format
 */

import React from 'react';
import { StatusBar, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LaunchGate } from './navigation/LaunchGate';

function App(): React.JSX.Element {
  const isDarkMode = useColorScheme() === 'dark';

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <LaunchGate />
    </SafeAreaProvider>
  );
}

export default App;
