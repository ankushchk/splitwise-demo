import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
  Platform,
  Clipboard,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGroupDetails } from '../../hooks/useGroups';
import { useAuthStore } from '../../store/authStore';

export default function GroupDetailScreen({ route, navigation }: any) {
  const { groupId } = route.params;
  const { data: details, isLoading, refetch } = useGroupDetails(groupId);
  const { user } = useAuthStore();

  const handleCopyInviteCode = () => {
    if (details?.group.invite_code) {
      Clipboard.setString(details.group.invite_code);
      Alert.alert('Code Copied', 'Group invite code copied to clipboard!');
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  if (!details) {
    return (
      <View style={styles.error}>
        <Text style={styles.errorText}>Group not found.</Text>
        <TouchableOpacity style={styles.errorBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.errorBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const { group, members, expenses } = details;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#6366f1" />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {group.name}
        </Text>
        <TouchableOpacity style={styles.refreshBtn} onPress={() => refetch()}>
          <Ionicons name="refresh" size={22} color="#6366f1" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Hero Card */}
        <View style={styles.hero}>
          <Text style={styles.heroIcon}>{group.icon}</Text>
          <Text style={styles.heroName}>{group.name}</Text>
          <Text style={styles.heroCategory}>{group.category.toUpperCase()}</Text>

          {/* Invite Code block */}
          <TouchableOpacity style={styles.inviteBox} onPress={handleCopyInviteCode} activeOpacity={0.7}>
            <Text style={styles.inviteLabel}>INVITE CODE</Text>
            <View style={styles.inviteRow}>
              <Text style={styles.inviteCode}>{group.invite_code}</Text>
              <Ionicons name="copy-outline" size={16} color="#818cf8" />
            </View>
          </TouchableOpacity>
        </View>

        {/* Members List */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Members & Balances</Text>
          <View style={styles.cardList}>
            {members.map((m) => {
              const isCurrentUser = m.user_id === user?.id;
              const balance = m.net_balance;
              const isOwed = balance > 0;
              const isOwing = balance < 0;

              return (
                <View key={m.user_id} style={styles.memberRow}>
                  <View style={styles.memberLeft}>
                    <View style={[styles.avatar, isCurrentUser && styles.avatarSelf]}>
                      <Text style={styles.avatarText}>
                        {(m.profile?.full_name ?? 'U').charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.memberName} numberOfLines={1}>
                      {m.profile?.full_name ?? 'User'} {isCurrentUser && '(You)'}
                    </Text>
                  </View>
                  <View style={styles.memberRight}>
                    {balance === 0 ? (
                      <Text style={styles.balanceSettled}>Settled up</Text>
                    ) : (
                      <Text style={[
                        styles.balanceValue,
                        isOwed ? styles.balanceOwed : styles.balanceOwing,
                      ]}>
                        {isOwed ? '+' : '-'}₹{Math.abs(balance).toFixed(2)}
                      </Text>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Expenses Feed */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Expenses</Text>
          {expenses.length === 0 ? (
            <View style={styles.emptyFeed}>
              <Text style={styles.emptyFeedIcon}>💸</Text>
              <Text style={styles.emptyFeedTitle}>No Expenses Yet</Text>
              <Text style={styles.emptyFeedText}>Tap the button below to add your first group expense.</Text>
            </View>
          ) : (
            <View style={styles.cardList}>
              {expenses.map((exp, idx) => {
                const payerName = exp.paid_by === user?.id
                  ? 'You'
                  : exp.payer?.full_name?.split(' ')[0] ?? 'Someone';

                return (
                  <View key={exp.id}>
                    <View style={styles.expenseRow}>
                      <View style={styles.expenseLeft}>
                        <Text style={styles.expenseIcon}>🛍️</Text>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.expenseTitle} numberOfLines={1}>
                            {exp.title}
                          </Text>
                          <Text style={styles.expenseMeta}>
                            Paid by <Text style={{ fontWeight: '600' }}>{payerName}</Text> · {new Date(exp.created_at).toLocaleDateString()}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.expenseRight}>
                        <Text style={styles.expenseAmount}>₹{Number(exp.amount).toFixed(2)}</Text>
                      </View>
                    </View>
                    {idx < expenses.length - 1 && <View style={styles.divider} />}
                  </View>
                );
              })}
            </View>
          )}
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Floating Action Buttons */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.settleBtn}
          onPress={() => navigation.navigate('SettleUp', { groupId: group.id })}
        >
          <Ionicons name="swap-horizontal" size={20} color="#fff" />
          <Text style={styles.settleBtnText}>Settle Up</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => navigation.navigate('AddExpense', { groupId: group.id })}
        >
          <Ionicons name="add" size={24} color="#fff" />
          <Text style={styles.addBtnText}>Add Expense</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0f172a',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 44,
  },
  loading: {
    flex: 1,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: {
    flex: 1,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  errorText: { color: '#64748b', fontSize: 16 },
  errorBtn: { backgroundColor: '#6366f1', borderRadius: 10, paddingHorizontal: 20, paddingVertical: 10 },
  errorBtnText: { color: '#fff', fontWeight: '700' },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  backBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  refreshBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#f8fafc', flex: 1, textAlign: 'center', marginHorizontal: 8 },

  scroll: { flex: 1 },

  // Hero Card
  hero: {
    alignItems: 'center',
    padding: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  heroIcon: { fontSize: 56, marginBottom: 8 },
  heroName: { fontSize: 24, fontWeight: '800', color: '#f8fafc', marginBottom: 4 },
  heroCategory: { fontSize: 10, fontWeight: '700', color: '#64748b', letterSpacing: 1, marginBottom: 16 },

  inviteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 14,
    gap: 12,
  },
  inviteLabel: { fontSize: 9, fontWeight: '700', color: '#64748b', letterSpacing: 0.5 },
  inviteRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  inviteCode: { fontSize: 14, fontWeight: '700', color: '#818cf8', letterSpacing: 1 },

  // Sections
  section: {
    paddingHorizontal: 16,
    marginTop: 24,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#f1f5f9', marginBottom: 12 },
  cardList: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 4,
    overflow: 'hidden',
  },

  // Member Rows
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  memberLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#475569',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarSelf: { backgroundColor: '#4f46e5' },
  avatarText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  memberName: { fontSize: 15, fontWeight: '600', color: '#cbd5e1', flex: 1 },
  memberRight: { alignItems: 'flex-end' },
  balanceSettled: { fontSize: 13, color: '#475569', fontWeight: '500' },
  balanceValue: { fontSize: 14, fontWeight: '700' },
  balanceOwed: { color: '#4ade80' },
  balanceOwing: { color: '#f87171' },

  // Expense Feed
  emptyFeed: {
    alignItems: 'center',
    padding: 32,
    gap: 8,
  },
  emptyFeedIcon: { fontSize: 40 },
  emptyFeedTitle: { fontSize: 15, fontWeight: '700', color: '#cbd5e1' },
  emptyFeedText: { fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 18 },

  expenseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  expenseLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  expenseIcon: { fontSize: 24 },
  expenseTitle: { fontSize: 15, fontWeight: '600', color: '#f8fafc', marginBottom: 2 },
  expenseMeta: { fontSize: 12, color: '#64748b' },
  expenseRight: { alignItems: 'flex-end' },
  expenseAmount: { fontSize: 15, fontWeight: '700', color: '#cbd5e1' },

  divider: { height: 1, backgroundColor: '#334155', marginHorizontal: 14 },

  // Footer Buttons
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
    backgroundColor: '#0f172a',
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    gap: 12,
  },
  settleBtn: {
    flex: 1,
    backgroundColor: '#10b981',
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  settleBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  addBtn: {
    flex: 1,
    backgroundColor: '#6366f1',
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  addBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
