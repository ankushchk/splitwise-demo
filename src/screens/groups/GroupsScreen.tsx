import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  Platform,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGroups, useJoinGroup } from '../../hooks/useGroups';

export default function GroupsScreen({ navigation }: any) {
  const { data: groups, isLoading, refetch } = useGroups();
  const joinMutation = useJoinGroup();

  const [inviteCode, setInviteCode] = useState('');
  const [showJoinPanel, setShowJoinPanel] = useState(false);

  const handleJoinGroup = async () => {
    if (!inviteCode.trim()) {
      Alert.alert('Error', 'Please enter a valid invite code.');
      return;
    }

    try {
      const group = await joinMutation.mutateAsync(inviteCode);
      Alert.alert('Success', `Successfully joined group: ${group.name}`);
      setInviteCode('');
      setShowJoinPanel(false);
      refetch();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to join group.');
    }
  };

  const renderGroupCard = ({ item }: { item: any }) => {
    const balance = item.your_balance ?? 0;
    const isOwed = balance > 0;
    const isOwing = balance < 0;

    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.8}
        onPress={() => navigation.navigate('GroupDetail', { groupId: item.id })}
      >
        <View style={styles.cardLeft}>
          <Text style={styles.icon}>{item.icon}</Text>
          <View>
            <Text style={styles.name}>{item.name}</Text>
            <Text style={styles.category}>{item.category.toUpperCase()}</Text>
          </View>
        </View>
        <View style={styles.cardRight}>
          {balance === 0 ? (
            <Text style={styles.balanceSettled}>Settled up</Text>
          ) : (
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={isOwed ? styles.balanceOwedLabel : styles.balanceOwingLabel}>
                {isOwed ? 'owes you' : 'you owe'}
              </Text>
              <Text style={isOwed ? styles.balanceOwed : styles.balanceOwing}>
                ₹{Math.abs(balance).toFixed(2)}
              </Text>
            </View>
          )}
          <Ionicons name="chevron-forward" size={16} color="#475569" style={{ marginLeft: 8 }} />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Groups</Text>
          <Text style={styles.subtitle}>Manage your split expenses</Text>
        </View>
        <View style={styles.headerBtns}>
          <TouchableOpacity
            style={styles.headerIconBtn}
            onPress={() => setShowJoinPanel(!showJoinPanel)}
          >
            <Ionicons name="enter-outline" size={22} color="#6366f1" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerIconBtn}
            onPress={() => navigation.navigate('CreateGroup')}
          >
            <Ionicons name="add" size={24} color="#6366f1" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Join Group Input Panel */}
      {showJoinPanel && (
        <View style={styles.joinPanel}>
          <Text style={styles.joinTitle}>Join a Group</Text>
          <Text style={styles.joinSub}>Enter the 6-digit invite code shared by your friend.</Text>
          <View style={styles.joinRow}>
            <TextInput
              style={styles.joinInput}
              value={inviteCode}
              onChangeText={setInviteCode}
              placeholder="e.g. AB12CD"
              placeholderTextColor="#475569"
              autoCapitalize="characters"
              maxLength={6}
            />
            <TouchableOpacity
              style={styles.joinBtn}
              onPress={handleJoinGroup}
              disabled={joinMutation.isPending}
            >
              {joinMutation.isPending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.joinBtnText}>Join</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Content */}
      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#6366f1" />
        </View>
      ) : groups && groups.length > 0 ? (
        <FlatList
          data={groups}
          keyExtractor={(item) => item.id}
          renderItem={renderGroupCard}
          contentContainerStyle={styles.list}
          refreshing={isLoading}
          onRefresh={refetch}
        />
      ) : (
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>👥</Text>
          <Text style={styles.emptyTitle}>No Groups Yet</Text>
          <Text style={styles.emptyText}>Create a group or join an existing one using an invite code to start splitting expenses.</Text>
          <View style={styles.emptyActions}>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => navigation.navigate('CreateGroup')}
            >
              <Text style={styles.primaryBtnText}>Create Group</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => setShowJoinPanel(true)}
            >
              <Text style={styles.secondaryBtnText}>Enter Invite Code</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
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
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  title: { fontSize: 24, fontWeight: '800', color: '#f8fafc' },
  subtitle: { fontSize: 13, color: '#64748b', marginTop: 2 },
  headerBtns: { flexDirection: 'row', gap: 10 },
  headerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Join Panel
  joinPanel: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#334155',
    gap: 8,
  },
  joinTitle: { fontSize: 16, fontWeight: '700', color: '#f8fafc' },
  joinSub: { fontSize: 13, color: '#64748b', lineHeight: 18 },
  joinRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  joinInput: {
    flex: 1,
    height: 48,
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    color: '#f8fafc',
    fontSize: 16,
    paddingHorizontal: 14,
    fontWeight: '700',
    letterSpacing: 2,
  },
  joinBtn: {
    backgroundColor: '#6366f1',
    borderRadius: 10,
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
    height: 48,
  },
  joinBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },

  // List & Cards
  list: { padding: 16, gap: 12 },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardLeft: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  icon: { fontSize: 32 },
  name: { fontSize: 16, fontWeight: '700', color: '#f8fafc' },
  category: { fontSize: 10, fontWeight: '600', color: '#64748b', marginTop: 2, letterSpacing: 0.5 },
  cardRight: { flexDirection: 'row', alignItems: 'center' },
  balanceSettled: { fontSize: 13, color: '#64748b', fontWeight: '500' },
  balanceOwedLabel: { fontSize: 10, color: '#64748b', marginBottom: 2 },
  balanceOwingLabel: { fontSize: 10, color: '#64748b', marginBottom: 2 },
  balanceOwed: { fontSize: 15, fontWeight: '700', color: '#4ade80' },
  balanceOwing: { fontSize: 15, fontWeight: '700', color: '#f87171' },

  // States
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 8,
  },
  emptyIcon: { fontSize: 64, marginBottom: 12 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: '#f1f5f9' },
  emptyText: { fontSize: 14, color: '#64748b', textAlign: 'center', lineHeight: 22, paddingHorizontal: 16 },
  emptyActions: { width: '100%', gap: 12, marginTop: 24 },
  primaryBtn: {
    backgroundColor: '#6366f1',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  secondaryBtn: {
    backgroundColor: 'transparent',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  secondaryBtnText: { color: '#cbd5e1', fontSize: 16, fontWeight: '700' },
});
