import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGroups, useGroupDetails } from '../../hooks/useGroups';
import { useAddSettlement } from '../../hooks/useSettlements';
import { useAuthStore } from '../../store/authStore';

type Debt = {
  fromUser: string;
  fromName: string;
  toUser: string;
  toName: string;
  amount: number;
};

// Debt simplification algorithm
function resolveDebts(members: any[]): Debt[] {
  const debtors = members
    .filter((m) => m.net_balance < -0.01)
    .map((m) => ({
      id: m.user_id,
      name: m.profile?.full_name ?? 'Someone',
      amount: Math.abs(m.net_balance),
    }))
    .sort((a, b) => b.amount - a.amount);

  const creditors = members
    .filter((m) => m.net_balance > 0.01)
    .map((m) => ({
      id: m.user_id,
      name: m.profile?.full_name ?? 'Someone',
      amount: m.net_balance,
    }))
    .sort((a, b) => b.amount - a.amount);

  const transactions: Debt[] = [];
  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    const debtor = debtors[dIdx];
    const creditor = creditors[cIdx];

    const amount = Math.min(debtor.amount, creditor.amount);

    if (amount > 0.01) {
      transactions.push({
        fromUser: debtor.id,
        fromName: debtor.name,
        toUser: creditor.id,
        toName: creditor.name,
        amount: Number(amount.toFixed(2)),
      });
    }

    debtor.amount -= amount;
    creditor.amount -= amount;

    if (debtor.amount < 0.01) dIdx++;
    if (creditor.amount < 0.01) cIdx++;
  }

  return transactions;
}

export default function SettleUpScreen({ route, navigation }: any) {
  const routeParams = route?.params ?? {};
  const initialGroupId = routeParams.groupId ?? '';

  const { user } = useAuthStore();
  const { data: groups, isLoading: loadingGroups } = useGroups();
  const addSettlementMutation = useAddSettlement();

  const [selectedGroupId, setSelectedGroupId] = useState(initialGroupId);
  const [showGroupDropdown, setShowGroupDropdown] = useState(false);

  // Fetch group details for calculation
  const { data: groupDetails, isLoading: loadingDetails, refetch } = useGroupDetails(selectedGroupId);

  // Auto-select first group if no initial group set
  useEffect(() => {
    if (groups && groups.length > 0 && !selectedGroupId) {
      setSelectedGroupId(groups[0].id);
    }
  }, [groups, selectedGroupId]);

  const selectedGroup = groups?.find((g) => g.id === selectedGroupId);
  const members = groupDetails?.members ?? [];
  const debts = resolveDebts(members);

  const handleRecordSettlement = async (debt: Debt) => {
    Alert.alert(
      'Confirm Settlement',
      `Record payment of ₹${debt.amount.toFixed(2)} from ${debt.fromUser === user?.id ? 'You' : debt.fromName} to ${debt.toUser === user?.id ? 'You' : debt.toName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Record Payment',
          onPress: async () => {
            try {
              await addSettlementMutation.mutateAsync({
                groupId: selectedGroupId,
                fromUser: debt.fromUser,
                toUser: debt.toUser,
                amount: debt.amount,
                paymentMethod: 'cash',
                paymentRef: 'Settled on SplitSmart',
              });
              Alert.alert('Success', 'Payment recorded successfully!');
              refetch();
            } catch (e: any) {
              Alert.alert('Error', e.message || 'Failed to record settlement.');
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />

      {/* Header */}
      <View style={styles.header}>
        {initialGroupId ? (
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color="#6366f1" />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 40 }} />
        )}
        <Text style={styles.title}>Settle Up</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Group Selector */}
        <Text style={styles.label}>Select Group</Text>
        {initialGroupId ? (
          <View style={styles.staticGroup}>
            <Text style={styles.staticGroupIcon}>{selectedGroup?.icon ?? '👥'}</Text>
            <Text style={styles.staticGroupName}>{selectedGroup?.name ?? 'Loading...'}</Text>
          </View>
        ) : (
          <View>
            <TouchableOpacity
              style={styles.dropdownTrigger}
              onPress={() => setShowGroupDropdown(!showGroupDropdown)}
            >
              <Text style={styles.dropdownText}>
                {selectedGroup ? `${selectedGroup.icon}  ${selectedGroup.name}` : 'Select a group'}
              </Text>
              <Ionicons
                name={showGroupDropdown ? 'chevron-up' : 'chevron-down'}
                size={20}
                color="#64748b"
              />
            </TouchableOpacity>

            {showGroupDropdown && groups && (
              <View style={styles.dropdownOptions}>
                {groups.map((g) => (
                  <TouchableOpacity
                    key={g.id}
                    style={styles.dropdownItem}
                    onPress={() => {
                      setSelectedGroupId(g.id);
                      setShowGroupDropdown(false);
                    }}
                  >
                    <Text style={styles.dropdownItemText}>
                      {g.icon}  {g.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Debts list */}
        <Text style={styles.label}>Balances & Debts</Text>
        {loadingDetails ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#6366f1" />
          </View>
        ) : !selectedGroupId ? (
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>⇌</Text>
            <Text style={styles.emptyText}>Create or select a group to settle balances.</Text>
          </View>
        ) : debts.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>🎉</Text>
            <Text style={styles.emptyTitle}>All Settled Up!</Text>
            <Text style={styles.emptyText}>Everyone in this group is fully settled. No payments needed.</Text>
          </View>
        ) : (
          <View style={styles.debtCardList}>
            {debts.map((debt, idx) => {
              const involvesUser = debt.fromUser === user?.id || debt.toUser === user?.id;
              const userOwes = debt.fromUser === user?.id;

              return (
                <View key={idx}>
                  <View style={styles.debtRow}>
                    <View style={styles.debtLeft}>
                      <Text style={styles.debtIcon}>💸</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.debtText}>
                          <Text style={styles.actorName}>{debt.fromUser === user?.id ? 'You' : debt.fromName}</Text>
                          {' owe '}
                          <Text style={styles.actorName}>{debt.toUser === user?.id ? 'You' : debt.toName}</Text>
                        </Text>
                        <Text style={styles.debtAmount}>₹{debt.amount.toFixed(2)}</Text>
                      </View>
                    </View>
                    {involvesUser && (
                      <TouchableOpacity
                        style={[
                          styles.settleBtn,
                          userOwes ? styles.settleBtnPay : styles.settleBtnReceive,
                        ]}
                        onPress={() => handleRecordSettlement(debt)}
                        disabled={addSettlementMutation.isPending}
                      >
                        <Text style={styles.settleBtnText}>
                          {userOwes ? 'Pay' : 'Received'}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  {idx < debts.length - 1 && <View style={styles.divider} />}
                </View>
              );
            })}
          </View>
        )}
        <View style={{ height: 60 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0f172a',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 44,
  },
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
  title: { fontSize: 18, fontWeight: '700', color: '#f8fafc' },

  scroll: { flex: 1 },
  scrollContent: { padding: 24, gap: 14 },

  label: { fontSize: 13, fontWeight: '600', color: '#94a3b8', letterSpacing: 0.5, marginTop: 4 },

  // Dropdown
  staticGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderWidth: 1.5,
    borderColor: '#1e293b',
    borderRadius: 12,
    padding: 14,
    gap: 12,
  },
  staticGroupIcon: { fontSize: 24 },
  staticGroupName: { fontSize: 16, fontWeight: '700', color: '#94a3b8' },

  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    padding: 14,
  },
  dropdownText: { color: '#cbd5e1', fontSize: 16, fontWeight: '600' },
  dropdownOptions: {
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    marginTop: 6,
    overflow: 'hidden',
  },
  dropdownItem: {
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#0f172a',
  },
  dropdownItemText: { color: '#cbd5e1', fontSize: 15, fontWeight: '600' },

  // Debts List
  debtCardList: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
    padding: 4,
    overflow: 'hidden',
  },
  debtRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  debtLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  debtIcon: { fontSize: 24 },
  debtText: { fontSize: 14, color: '#cbd5e1', marginBottom: 4 },
  actorName: { fontWeight: '700', color: '#f8fafc' },
  debtAmount: { fontSize: 16, fontWeight: '800', color: '#818cf8' },

  settleBtn: {
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  settleBtnPay: { backgroundColor: '#ef4444' },
  settleBtnReceive: { backgroundColor: '#10b981' },
  settleBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },

  divider: { height: 1, backgroundColor: '#334155', marginHorizontal: 14 },

  // States
  center: { padding: 40, alignItems: 'center', justifyContent: 'center' },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 8,
    backgroundColor: '#1e293b',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  emptyIcon: { fontSize: 48, marginBottom: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#cbd5e1' },
  emptyText: { fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 18 },
});
