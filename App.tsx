import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  Platform,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import {
  checkIfHasSMSPermission,
  requestReadSMSPermission,
  startReadSMS,
} from "@maniac-tech/react-native-expo-read-sms";

// ---------- Types ----------

type SMSMessage = {
  id: string;
  sender: string;
  body: string;
  receivedAt: Date;
};

type PermissionState = "unknown" | "granted" | "denied" | "loading";

// ---------- Helpers ----------

function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// ---------- Components ----------

function MessageCard({ msg }: { msg: SMSMessage }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.sender} numberOfLines={1}>
          {msg.sender}
        </Text>
        <Text style={styles.time}>{formatTime(msg.receivedAt)}</Text>
      </View>
      <Text style={styles.body} numberOfLines={3}>
        {msg.body}
      </Text>
    </View>
  );
}

function EmptyState() {
  return (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyIcon}>📭</Text>
      <Text style={styles.emptyTitle}>Waiting for messages…</Text>
      <Text style={styles.emptyBody}>
        New SMS messages will appear here as they arrive on the device.
      </Text>
    </View>
  );
}

// ---------- Main App ----------

export default function App() {
  const [permission, setPermission] = useState<PermissionState>("unknown");
  const [messages, setMessages] = useState<SMSMessage[]>([]);
  const [listening, setListening] = useState(false);

  // Check existing permission on mount
  useEffect(() => {
    (async () => {
      try {
        const status = await checkIfHasSMSPermission();
        if (status.hasReadSmsPermission && status.hasReceiveSmsPermission) {
          setPermission("granted");
        } else {
          setPermission("unknown");
        }
      } catch {
        setPermission("unknown");
      }
    })();
  }, []);

  // Start listening whenever permission is granted
  useEffect(() => {
    if (permission !== "granted" || listening) return;

    setListening(true);
    startReadSMS(
      (sender: string, body: string) => {
        const newMsg: SMSMessage = {
          id: `${Date.now()}-${Math.random()}`,
          sender,
          body,
          receivedAt: new Date(),
        };
        setMessages((prev) => [newMsg, ...prev]);
      },
      (error: string) => {
        Alert.alert("SMS Error", error);
        setListening(false);
      }
    );
  }, [permission, listening]);

  const handleRequestPermission = useCallback(async () => {
    setPermission("loading");
    try {
      const granted = await requestReadSMSPermission();
      setPermission(granted ? "granted" : "denied");
      if (!granted) {
        Alert.alert(
          "Permission Denied",
          "SplitSmart needs SMS access to automatically detect transaction messages. Please enable it in your device settings."
        );
      }
    } catch (e) {
      setPermission("denied");
    }
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />

      {/* Top Bar */}
      <View style={styles.topBar}>
        <View>
          <Text style={styles.appName}>SplitSmart</Text>
          <Text style={styles.appSub}>SMS Transaction Detector</Text>
        </View>
        {permission === "granted" && (
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>LIVE</Text>
          </View>
        )}
      </View>

      {/* Body */}
      {permission === "loading" ? (
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color="#6366f1" />
          <Text style={styles.loadingText}>Requesting permission…</Text>
        </View>
      ) : permission === "denied" ? (
        <View style={styles.centerContent}>
          <Text style={styles.deniedIcon}>🔒</Text>
          <Text style={styles.deniedTitle}>SMS Access Denied</Text>
          <Text style={styles.deniedBody}>
            Please grant SMS permission in your device Settings → Apps →
            SplitSmart → Permissions.
          </Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={handleRequestPermission}
          >
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      ) : permission === "unknown" ? (
        <View style={styles.centerContent}>
          <Text style={styles.permIcon}>💬</Text>
          <Text style={styles.permTitle}>Enable SMS Reading</Text>
          <Text style={styles.permBody}>
            SplitSmart reads your incoming SMS messages to automatically detect
            bank transactions and split expenses with friends.
          </Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleRequestPermission}
          >
            <Text style={styles.primaryButtonText}>Grant SMS Permission</Text>
          </TouchableOpacity>
        </View>
      ) : (
        /* permission === "granted" */
        <View style={styles.flex1}>
          <View style={styles.countRow}>
            <Text style={styles.countText}>
              {messages.length === 0
                ? "No messages yet"
                : `${messages.length} message${messages.length !== 1 ? "s" : ""} captured`}
            </Text>
          </View>
          <FlatList
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <MessageCard msg={item} />}
            ListEmptyComponent={<EmptyState />}
            contentContainerStyle={
              messages.length === 0 ? styles.flex1 : styles.listContent
            }
          />
        </View>
      )}
    </View>
  );
}

// ---------- Styles ----------

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0f172a",
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight ?? 0) : 44,
  },
  flex1: { flex: 1 },

  /* Top Bar */
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#1e293b",
  },
  appName: {
    fontSize: 22,
    fontWeight: "800",
    color: "#f8fafc",
    letterSpacing: -0.5,
  },
  appSub: { fontSize: 12, color: "#64748b", marginTop: 2 },

  /* Live badge */
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#14532d",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 5,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#4ade80",
  },
  liveText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#4ade80",
    letterSpacing: 1,
  },

  /* Count row */
  countRow: {
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  countText: { fontSize: 13, color: "#64748b" },

  /* Message card */
  listContent: { paddingHorizontal: 16, paddingBottom: 24 },
  card: {
    backgroundColor: "#1e293b",
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#334155",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  sender: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: "#a5b4fc",
    marginRight: 8,
  },
  time: { fontSize: 12, color: "#475569" },
  body: { fontSize: 14, color: "#cbd5e1", lineHeight: 20 },

  /* Empty state */
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 40,
  },
  emptyIcon: { fontSize: 56, marginBottom: 16 },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#f1f5f9",
    marginBottom: 8,
    textAlign: "center",
  },
  emptyBody: {
    fontSize: 14,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 20,
  },

  /* Centered permission / error screens */
  centerContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 36,
  },
  permIcon: { fontSize: 64, marginBottom: 20 },
  permTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#f8fafc",
    marginBottom: 12,
    textAlign: "center",
  },
  permBody: {
    fontSize: 15,
    color: "#94a3b8",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 32,
  },

  primaryButton: {
    backgroundColor: "#6366f1",
    borderRadius: 14,
    paddingVertical: 15,
    paddingHorizontal: 32,
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },

  deniedIcon: { fontSize: 64, marginBottom: 20 },
  deniedTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#f87171",
    marginBottom: 12,
    textAlign: "center",
  },
  deniedBody: {
    fontSize: 14,
    color: "#94a3b8",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 28,
  },
  retryButton: {
    backgroundColor: "#1e293b",
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 28,
    borderWidth: 1,
    borderColor: "#334155",
  },
  retryButtonText: {
    color: "#f8fafc",
    fontSize: 15,
    fontWeight: "600",
  },

  loadingText: {
    color: "#64748b",
    marginTop: 14,
    fontSize: 14,
  },
});
