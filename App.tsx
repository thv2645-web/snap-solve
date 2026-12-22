import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppTab, BottomTabBar } from './src/components/BottomTabBar';
import { ManualSolveModal } from './src/components/ManualSolveModal';
import { COLORS } from './src/constants/theme';
import { AppProvider, useAppContext } from './src/context/AppContext';
import { CameraScreen } from './src/screens/CameraScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { SolutionScreen } from './src/screens/SolutionScreen';

function SnapSolveShell() {
  const {
    isReady,
    settings,
    apiKeys,
    history,
    activeResult,
    hasActiveVisionKey,
    setActiveResult,
    addResult,
  } = useAppContext();

  const [activeTab, setActiveTab] = useState<AppTab>('scan');
  const [manualModalState, setManualModalState] = useState<{
    visible: boolean;
    photoUri?: string;
    notice?: string;
  }>({ visible: false });

  if (!isReady) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={COLORS.accent} />
      </View>
    );
  }

  const openManualModal = (opts?: { photoUri?: string; notice?: string }) => {
    setManualModalState({
      visible: true,
      photoUri: opts?.photoUri,
      notice: opts?.notice,
    });
  };

  const closeManualModal = () => {
    setManualModalState({ visible: false });
  };

  const openSettings = () => {
    setActiveResult(null);
    setActiveTab('settings');
  };

  const scanAnother = () => {
    setActiveResult(null);
    setActiveTab('scan');
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {activeResult ? (
        <SolutionScreen
          result={activeResult}
          onBack={() => setActiveResult(null)}
          onScanAnother={scanAnother}
          onOpenSettings={openSettings}
        />
      ) : (
        <View style={styles.main}>
          <View style={styles.screenArea}>
            {activeTab === 'scan' && (
              <CameraScreen
                isActive={!activeResult && !manualModalState.visible}
                onOpenManual={openManualModal}
                onOpenSettings={openSettings}
              />
            )}
            {activeTab === 'history' && (
              <HistoryScreen
                onSelectResult={(item) => setActiveResult(item)}
                onGoToScan={() => setActiveTab('scan')}
              />
            )}
            {activeTab === 'settings' && <SettingsScreen />}
          </View>

          <BottomTabBar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            historyCount={history.length}
          />
        </View>
      )}

      <ManualSolveModal
        visible={manualModalState.visible}
        onClose={closeManualModal}
        onSolved={(result) => {
          closeManualModal();
          addResult(result);
        }}
        onOpenSettings={openSettings}
        settings={settings}
        apiKeys={apiKeys}
        hasActiveVisionKey={hasActiveVisionKey}
        photoUri={manualModalState.photoUri}
        notice={manualModalState.notice}
      />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <SnapSolveShell />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  main: {
    flex: 1,
  },
  screenArea: {
    flex: 1,
  },
  loading: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
