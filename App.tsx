import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import {
  checkIfHasSMSPermission,
  requestReadSMSPermission,
  startReadSMS,
} from '@maniac-tech/react-native-expo-read-sms';
import { useSMSStore } from './src/store/smsStore';
import RootNavigator from './src/navigation/RootNavigator';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000, // 1 min
      retry: 2,
    },
  },
});

// ─── SMS bootstrap (outside React tree for stability) ────────────────────────

function SMSBootstrap() {
  const addMessage = useSMSStore((s) => s.addMessage);

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const { hasReadSmsPermission, hasReceiveSmsPermission } =
          await checkIfHasSMSPermission();

        const hasAll = hasReadSmsPermission && hasReceiveSmsPermission;
        const granted = hasAll || (await requestReadSMSPermission());

        if (!granted || !mounted) return;

        startReadSMS(
          (sender: string, body: string) => {
            if (!mounted) return;
            addMessage({
              id: `${Date.now()}-${Math.random()}`,
              sender,
              body,
              receivedAt: new Date(),
            });
          },
          (error: string) => {
            console.warn('[SMS]', error);
          }
        );
      } catch (e) {
        console.warn('[SMS bootstrap]', e);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [addMessage]);

  return null;
}

// ─── Root ─────────────────────────────────────────────────────────────────────

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <SMSBootstrap />
        <RootNavigator />
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
