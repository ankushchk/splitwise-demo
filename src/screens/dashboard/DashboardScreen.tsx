import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  StatusBar,
  Platform,
  TouchableOpacity,
  RefreshControl,
  FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import { useSMSStore } from '../../store/smsStore';
import { supabase } from '../../lib/supabase';
import { useGroups } from '../../hooks/useGroups';
import { useDashboardSummary, useRecentActivity } from '../../hooks/useDashboard';
import { BalanceSummary, Group, ActivityItem, SMSTransaction } from '../../types';

// ─── Sub-components ───────────────────────────────────────────────────────────

function BalanceHero({ summary }: { summary: BalanceSummary }) {
  const net = summary.net;
  const isPositive = net >= 0;

  return (
    <View style={[styles.hero, isPositive ? styles.heroPositive : styles.heroNegative]}>
      <Text style={styles.heroLabel}>Overall balance</Text>
      <Text style={styles.heroAmount}>
        {isPositive ? '+' : '-'}₹{Math.abs(net).toFixed(2)}
      </Text>
      <View style={styles.heroRow}>
        <View style={styles.heroStat}>
          <Ionicons name="arrow-down-circle" size={16} color="#4ade80" />
          <Text style={styles.heroStatLabel}>Owed to you</Text>
          <Text style={styles.heroStatValue}>₹{summary.total_owed.toFixed(2)}</Text>
        </View>
        <View style={styles.heroDivider} />
        <View style={styles.heroStat}>
          <Ionicons name="arrow-up-circle" size={16} color="#f87171" />
          <Text style={styles.heroStatLabel}>You owe</Text>
          <Text style={styles.heroStatValue}>₹{summary.total_owing.toFixed(2)}</Text>
        </View>
      </View>
    </View>
  );
}

function SMSBanner({ msg, onDismiss, onAddExpense }: {
  msg: SMSTransaction;
  onDismiss: (id: string) => void;
  onAddExpense: (msg: SMSTransaction) => void;
}) {
  if (!msg.parsed) return null;
  const { amount, merchant, type } = msg.parsed;

  return (
    <View style={styles.smsBanner}>
      <View style={styles.smsBannerLeft}>
        <Text style={styles.smsBannerIcon}>{type === 'debit' ? '💳' : '💰'}</Text>
        <View>
          <Text style={styles.smsBannerTitle}>
            {type === 'debit' ? 'Spent' : 'Received'} ₹{amount.toFixed(2)}
            {merchant ? ` at ${merchant}` : ''}
          </Text>
          <Text style={styles.smsBannerSub}>Tap to add as expense</Text>
        </View>
      </View>
      <View style={styles.smsBannerActions}>
        <TouchableOpacity
          style={styles.smsBannerBtn}
          onPress={() => onAddExpense(msg)}
        >
          <Text style={styles.smsBannerBtnText}>Add</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => onDismiss(msg.id)}>
          <Ionicons name="close" size={18} color="#64748b" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

function GroupChip({ group, onPress }: { group: Group; onPress: () => void }) {
  const isOwed = (group.your_balance ?? 0) > 0;
  const isOwing = (group.your_balance ?? 0) < 0;
  const hasBalance = group.your_balance !== 0 && group.your_balance !== undefined;

  return (
    <TouchableOpacity style={styles.groupChip} onPress={onPress} activeOpacity={0.8}>
      <Text style={styles.groupChipIcon}>{group.icon}</Text>
      <Text style={styles.groupChipName} numberOfLines={1}>{group.name}</Text>
      {hasBalance && (
        <Text style={[
          styles.groupChipBalance,
          isOwed ? styles.balanceOwed : styles.balanceOwing,
        ]}>
          {isOwed ? '+' : '-'}₹{Math.abs(group.your_balance!)}
        </Text>
      )}
    </TouchableOpacity>
  );
}

function ActivityRow({ item }: { item: ActivityItem }) {
  const isExpense = item.type === 'expense';
  return (
    <View style={styles.activityRow}>
      <View style={[styles.activityDot, isExpense ? styles.dotExpense : styles.dotSettle]} />
      <View style={styles.activityContent}>
        <Text style={styles.activityTitle} numberOfLines={1}>
          <Text style={styles.activityActor}>{item.actor_name}</Text>
          {isExpense ? ' added ' : ' settled '}
          <Text style={styles.activityAmount}>₹{item.amount}</Text>
        </Text>
        <Text style={styles.activityMeta}>
          {item.group_name} · {formatRelativeTime(item.created_at)}
        </Text>
      </View>
    </View>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatRelativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

// ─── Mock data (replace with Supabase queries once DB is set up) ──────────────

const MOCK_SUMMARY: BalanceSummary = {
  total_owed: 1450,
  total_owing: 820,
  net: 630,
};

const MOCK_GROUPS: Group[] = [
  { id: '1', name: 'Goa Trip', category: 'trip', icon: '🏖️', invite_code: 'abc', created_by: '', currency: 'INR', created_at: '', your_balance: -500 },
  { id: '2', name: 'Home', category: 'home', icon: '🏠', invite_code: 'def', created_by: '', currency: 'INR', created_at: '', your_balance: 1450 },
  { id: '3', name: 'Office Lunch', category: 'event', icon: '🍱', invite_code: 'ghi', created_by: '', currency: 'INR', created_at: '', your_balance: 0 },
];


const MOCK_ACTIVITY: ActivityItem[] = [
  { id: '1', type: 'expense', group_id: '1', group_name: 'Goa Trip', title: 'Hotel', amount: 3200, currency: 'INR', actor_name: 'Rahul', created_at: new Date(Date.now() - 10 * 60000).toISOString() },
  { id: '2', type: 'settlement', group_id: '2', group_name: 'Home', title: '', amount: 500, currency: 'INR', actor_name: 'Priya', created_at: new Date(Date.now() - 3 * 3600000).toISOString() },
  { id: '3', type: 'expense', group_id: '2', group_name: 'Home', title: 'Groceries', amount: 840, currency: 'INR', actor_name: 'You', created_at: new Date(Date.now() - 86400000).toISOString() },
  { id: '4', type: 'expense', group_id: '3', group_name: 'Office Lunch', title: 'Biryani', amount: 360, currency: 'INR', actor_name: 'Amit', created_at: new Date(Date.now() - 2 * 86400000).toISOString() },
];

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function DashboardScreen({ navigation }: any) {
  const { profile } = useAuthStore();
  const { messages, dismissMessage } = useSMSStore();
  const [refreshing, setRefreshing] = useState(false);

  // Fetch live dashboard data
  const { data: summary, refetch: refetchSummary } = useDashboardSummary();
  const { data: groups, refetch: refetchGroups } = useGroups();
  const { data: activity, refetch: refetchActivity } = useRecentActivity();

  // Latest parseable SMS (for the banner)
  const latestSMS = messages.find((m) => m.parsed);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      refetchSummary(),
      refetchGroups(),
      refetchActivity(),
    ]);
    setRefreshing(false);
  }, [refetchSummary, refetchGroups, refetchActivity]);

  const greetingText = () => {
    const hour = new Date().getHours();
    const name = profile?.full_name?.split(' ')[0] ?? 'there';
    if (hour < 12) return `Good morning, ${name} ☀️`;
    if (hour < 18) return `Good afternoon, ${name} 👋`;
    return `Good evening, ${name} 🌙`;
  };

  const activeSummary = summary ?? { total_owed: 0, total_owing: 0, net: 0 };
  const activeGroups = groups ?? [];
  const activeActivity = activity ?? [];

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />

      {/* Top Bar */}
      <View style={styles.topBar}>
        <View>
          <Text style={styles.greeting}>{greetingText()}</Text>
          <Text style={styles.appName}>SplitSmart</Text>
        </View>
        <TouchableOpacity style={styles.avatarBtn} onPress={() => navigation.navigate('Profile')}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(profile?.full_name ?? 'U').charAt(0).toUpperCase()}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#6366f1"
          />
        }
      >
        {/* Balance Hero */}
        <View style={styles.section}>
          <BalanceHero summary={activeSummary} />
        </View>

        {/* SMS Auto-detect Banner */}
        {latestSMS && (
          <View style={styles.section}>
            <SMSBanner
              msg={latestSMS}
              onDismiss={dismissMessage}
              onAddExpense={(msg) => {
                navigation.navigate('AddExpense', { smsBody: msg.body });
              }}
            />
          </View>
        )}

        {/* Quick Actions */}
        <View style={styles.section}>
          <View style={styles.quickActions}>
            <TouchableOpacity
              style={styles.quickBtn}
              onPress={() => navigation.navigate('AddExpense', {})}
            >
              <View style={[styles.quickIcon, { backgroundColor: '#1e1b4b' }]}>
                <Ionicons name="add-circle" size={22} color="#818cf8" />
              </View>
              <Text style={styles.quickLabel}>Add Expense</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickBtn}
              onPress={() => navigation.navigate('SettleUp')}
            >
              <View style={[styles.quickIcon, { backgroundColor: '#14532d' }]}>
                <Ionicons name="swap-horizontal" size={22} color="#4ade80" />
              </View>
              <Text style={styles.quickLabel}>Settle Up</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickBtn}
              onPress={() => navigation.navigate('Groups')}
            >
              <View style={[styles.quickIcon, { backgroundColor: '#1c1917' }]}>
                <Ionicons name="people" size={22} color="#fb923c" />
              </View>
              <Text style={styles.quickLabel}>Groups</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickBtn}
              onPress={() => navigation.navigate('Groups')}
            >
              <View style={[styles.quickIcon, { backgroundColor: '#1e1a1a' }]}>
                <Ionicons name="scan" size={22} color="#f472b6" />
              </View>
              <Text style={styles.quickLabel}>Join Group</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Your Groups */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Your Groups</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Groups')}>
            <Text style={styles.sectionLink}>See all</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.groupsScroll}
          style={styles.groupsRow}
        >
          {activeGroups.map((g) => (
            <GroupChip
              key={g.id}
              group={g}
              onPress={() => navigation.navigate('GroupDetail', { groupId: g.id })}
            />
          ))}
          <TouchableOpacity
            style={[styles.groupChip, styles.groupChipAdd]}
            onPress={() => navigation.navigate('CreateGroup')}
          >
            <Ionicons name="add" size={22} color="#6366f1" />
            <Text style={[styles.groupChipName, { color: '#6366f1' }]}>New</Text>
          </TouchableOpacity>
        </ScrollView>

        {/* Recent Activity */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
        </View>

        <View style={styles.activityCard}>
          {activeActivity.length === 0 ? (
            <View style={{ padding: 24, alignItems: 'center' }}>
              <Text style={{ color: '#475569', fontSize: 14 }}>No recent activity yet</Text>
            </View>
          ) : (
            activeActivity.map((item, idx) => (
              <React.Fragment key={item.id}>
                <ActivityRow item={item} />
                {idx < activeActivity.length - 1 && <View style={styles.activityDivider} />}
              </React.Fragment>
            ))
          )}
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0f172a',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 44,
  },

  // Top Bar
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  greeting: { fontSize: 13, color: '#64748b', marginBottom: 2 },
  appName: { fontSize: 22, fontWeight: '800', color: '#f8fafc', letterSpacing: -0.5 },
  avatarBtn: {},
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#4f46e5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 16 },

  scroll: { flex: 1 },

  section: { paddingHorizontal: 16, marginBottom: 4 },

  // Hero Balance Card
  hero: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 4,
  },
  heroPositive: {
    backgroundColor: '#1e1b4b',
    borderWidth: 1,
    borderColor: '#312e81',
  },
  heroNegative: {
    backgroundColor: '#1c1917',
    borderWidth: 1,
    borderColor: '#292524',
  },
  heroLabel: { fontSize: 12, color: '#94a3b8', marginBottom: 4, letterSpacing: 0.5 },
  heroAmount: { fontSize: 38, fontWeight: '800', color: '#f8fafc', marginBottom: 16, letterSpacing: -1 },
  heroRow: { flexDirection: 'row', alignItems: 'center' },
  heroStat: { flex: 1, alignItems: 'center', gap: 4 },
  heroStatLabel: { fontSize: 11, color: '#64748b' },
  heroStatValue: { fontSize: 16, fontWeight: '700', color: '#e2e8f0' },
  heroDivider: { width: 1, height: 36, backgroundColor: '#334155', marginHorizontal: 8 },

  // SMS Banner
  smsBanner: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderLeftWidth: 3,
    borderLeftColor: '#6366f1',
    marginBottom: 4,
  },
  smsBannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  smsBannerIcon: { fontSize: 26 },
  smsBannerTitle: { fontSize: 13, fontWeight: '600', color: '#f1f5f9', marginBottom: 2 },
  smsBannerSub: { fontSize: 11, color: '#64748b' },
  smsBannerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  smsBannerBtn: {
    backgroundColor: '#6366f1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  smsBannerBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },

  // Quick Actions
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 4,
  },
  quickBtn: { alignItems: 'center', gap: 8, flex: 1 },
  quickIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: { fontSize: 11, color: '#94a3b8', fontWeight: '500', textAlign: 'center' },

  // Section headers
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 20,
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#f1f5f9' },
  sectionLink: { fontSize: 13, color: '#6366f1', fontWeight: '600' },

  // Group chips
  groupsRow: { marginBottom: 4 },
  groupsScroll: { paddingHorizontal: 16, gap: 10 },
  groupChip: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 14,
    width: 110,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#334155',
  },
  groupChipAdd: {
    borderStyle: 'dashed',
    borderColor: '#334155',
    backgroundColor: 'transparent',
  },
  groupChipIcon: { fontSize: 28 },
  groupChipName: { fontSize: 12, fontWeight: '600', color: '#e2e8f0', textAlign: 'center' },
  groupChipBalance: { fontSize: 12, fontWeight: '700' },
  balanceOwed: { color: '#4ade80' },
  balanceOwing: { color: '#f87171' },

  // Activity
  activityCard: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    marginHorizontal: 16,
    padding: 4,
    borderWidth: 1,
    borderColor: '#334155',
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  activityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotExpense: { backgroundColor: '#818cf8' },
  dotSettle: { backgroundColor: '#4ade80' },
  activityContent: { flex: 1 },
  activityTitle: { fontSize: 14, color: '#cbd5e1', marginBottom: 2 },
  activityActor: { fontWeight: '700', color: '#f1f5f9' },
  activityAmount: { fontWeight: '700', color: '#a5b4fc' },
  activityMeta: { fontSize: 12, color: '#475569' },
  activityDivider: {
    height: 1,
    backgroundColor: '#334155',
    marginHorizontal: 14,
  },
});
