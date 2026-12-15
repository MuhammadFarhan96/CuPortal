import React from 'react';
import { StatusBar } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { AppNavigation } from './navigation/AppNavigation';
import { AppErrorBoundary } from './components/AppErrorBoundary';

function ThemedApp() {
  const { theme } = useTheme();
  return <><StatusBar barStyle={theme.dark ? 'light-content' : 'dark-content'} />
    <AppErrorBoundary><AppNavigation /></AppErrorBoundary></>;
}

export default function App() {
  return <GestureHandlerRootView style={{ flex:1 }}>
    <SafeAreaProvider><ThemeProvider><AuthProvider><ThemedApp /></AuthProvider></ThemeProvider></SafeAreaProvider>
  </GestureHandlerRootView>;
}
