import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGroups, useGroupDetails } from '../../hooks/useGroups';
import { useAddExpense } from '../../hooks/useExpenses';
import { ExpenseCategory, SplitType } from '../../types';

const CATEGORIES: { label: string; value: ExpenseCategory; icon: string }[] = [
  { label: 'Food', value: 'food', icon: '🍔' },
  { label: 'Transport', value: 'transport', icon: '🚗' },
  { label: 'Hotel', value: 'accommodation', icon: '🏨' },
  { label: 'Shopping', value: 'shopping', icon: '🛒' },
  { label: 'Utilities', value: 'utilities', icon: '💡' },
  { label: 'Movies', value: 'entertainment', icon: '🍿' },
  { label: 'Health', value: 'health', icon: '🏥' },
  { label: 'Other', value: 'other', icon: '💸' },
];

// Simple SMS parser for pre-population
function parseSMSBody(body: string) {
  const isCredit = /credited|received|deposited/i.test(body);
  const isDebit = /debited|spent|paid|purchase|deducted/i.test(body);

  if (!isCredit && !isDebit) return null;

  const amountMatch = body.match(/(?:Rs\.?|₹|INR)\s*([\d,]+(?:\.\d{1,2})?)/i);
  const amount = amountMatch ? parseFloat(amountMatch[1].replace(/,/g, '')) : null;

  const merchantMatch = body.match(/(?:at|to|from)\s+([A-Za-z0-9 &'-]{3,30})/i);
  const merchant = merchantMatch ? merchantMatch[1].trim() : null;

  return {
    amount,
    merchant,
    type: isCredit ? 'credit' : 'debit',
  };
}

export default function AddExpenseScreen({ route, navigation }: any) {
  // Navigation parameters
  const routeParams = route.params ?? {};
  const initialGroupId = routeParams.groupId ?? '';
  const smsBody = routeParams.smsBody ?? '';

  const { data: groups, isLoading: loadingGroups } = useGroups();
  const addExpenseMutation = useAddExpense();

  // Form states
  const [selectedGroupId, setSelectedGroupId] = useState(initialGroupId);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('other');
  const [notes, setNotes] = useState('');
  const [showGroupDropdown, setShowGroupDropdown] = useState(false);

  // Fetch details of selected group to know the members
  const { data: groupDetails, isLoading: loadingGroupDetails } = useGroupDetails(selectedGroupId);

  // Parse SMS on load if available
  useEffect(() => {
    if (smsBody) {
      const parsed = parseSMSBody(smsBody);
      if (parsed) {
        if (parsed.amount) setAmount(parsed.amount.toString());
        if (parsed.merchant) setTitle(`Spent at ${parsed.merchant}`);
        setNotes(`Auto-detected from SMS: "${smsBody}"`);
        setCategory('food'); // default guess
      }
    }
  }, [smsBody]);

  // Set default group if groups list loads and no initial ID is set
  useEffect(() => {
    if (groups && groups.length > 0 && !selectedGroupId) {
      setSelectedGroupId(groups[0].id);
    }
  }, [groups, selectedGroupId]);

  const selectedGroup = groups?.find((g) => g.id === selectedGroupId);
  const members = groupDetails?.members ?? [];
  const parsedAmount = parseFloat(amount) || 0;
  const splitShare = members.length > 0 ? Number((parsedAmount / members.length).toFixed(2)) : 0;

  const handleSaveExpense = async () => {
    if (!selectedGroupId) {
      Alert.alert('Error', 'Please select a group.');
      return;
    }
    if (!title.trim()) {
      Alert.alert('Error', 'Please enter a description.');
      return;
    }
    if (parsedAmount <= 0) {
      Alert.alert('Error', 'Please enter a valid amount.');
      return;
    }
    if (members.length === 0) {
      Alert.alert('Error', 'This group has no members to split with.');
      return;
    }

    // Prepare equal splits list
    const splits = members.map((member) => ({
      userId: member.user_id,
      owedAmount: splitShare,
    }));

    try {
      await addExpenseMutation.mutateAsync({
        groupId: selectedGroupId,
        title: title.trim(),
        amount: parsedAmount,
        category,
        splitType: 'equal' as SplitType,
        notes: notes.trim() || null,
        smsSource: smsBody || null,
        splits,
      });

      Alert.alert('Success', 'Expense added successfully!');
      navigation.goBack();
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to add expense.');
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="close" size={24} color="#6366f1" />
        </TouchableOpacity>
        <Text style={styles.title}>Add Expense</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Group Selection */}
        <Text style={styles.label}>Group</Text>
        {initialGroupId ? (
          // Pre-selected and static if accessed from Group details
          <View style={styles.staticGroup}>
            <Text style={styles.staticGroupIcon}>{selectedGroup?.icon ?? '👥'}</Text>
            <Text style={styles.staticGroupName}>{selectedGroup?.name ?? 'Loading...'}</Text>
          </View>
        ) : (
          // Dropdown picker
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

        {/* Title */}
        <Text style={styles.label}>Description</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. Dinner, Rent, Fuel"
          placeholderTextColor="#475569"
          maxLength={50}
        />

        {/* Amount Input */}
        <Text style={styles.label}>Amount (₹)</Text>
        <TextInput
          style={[styles.input, styles.amountInput]}
          value={amount}
          onChangeText={setAmount}
          placeholder="0.00"
          placeholderTextColor="#475569"
          keyboardType="numeric"
        />

        {/* Category Picker */}
        <Text style={styles.label}>Category</Text>
        <View style={styles.categoryGrid}>
          {CATEGORIES.map((cat) => {
            const selected = category === cat.value;
            return (
              <TouchableOpacity
                key={cat.value}
                style={[styles.categoryBtn, selected && styles.categoryBtnActive]}
                onPress={() => setCategory(cat.value)}
              >
                <Text style={styles.categoryIcon}>{cat.icon}</Text>
                <Text style={[styles.categoryLabel, selected && styles.categoryLabelActive]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Split Preview */}
        {selectedGroupId && !loadingGroupDetails && members.length > 0 && parsedAmount > 0 && (
          <View style={styles.splitPreview}>
            <Ionicons name="information-circle-outline" size={18} color="#818cf8" />
            <Text style={styles.splitPreviewText}>
              Will be split equally among{' '}
              <Text style={{ fontWeight: '700', color: '#f8fafc' }}>{members.length}</Text> members:
              {'\n'}
              <Text style={{ fontWeight: '700', color: '#f8fafc' }}>₹{splitShare.toFixed(2)}</Text> each.
            </Text>
          </View>
        )}

        {/* Notes */}
        <Text style={styles.label}>Notes (Optional)</Text>
        <TextInput
          style={[styles.input, styles.notesInput]}
          value={notes}
          onChangeText={setNotes}
          placeholder="Add extra details..."
          placeholderTextColor="#475569"
          multiline
          numberOfLines={3}
        />

        {/* Submit */}
        <TouchableOpacity
          style={[styles.saveBtn, addExpenseMutation.isPending && styles.saveBtnDisabled]}
          onPress={handleSaveExpense}
          disabled={addExpenseMutation.isPending || loadingGroupDetails}
        >
          {addExpenseMutation.isPending ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveBtnText}>Save Expense</Text>
          )}
        </TouchableOpacity>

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
  input: {
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    color: '#f8fafc',
    fontSize: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  amountInput: {
    fontSize: 24,
    fontWeight: '800',
    color: '#f8fafc',
    paddingVertical: 12,
  },
  notesInput: {
    height: 80,
    textAlignVertical: 'top',
    fontSize: 14,
  },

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

  // Category Selector
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  categoryBtn: {
    width: '22%',
    aspectRatio: 1,
    backgroundColor: '#1e293b',
    borderWidth: 1.5,
    borderColor: '#334155',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  categoryBtnActive: {
    borderColor: '#6366f1',
    backgroundColor: '#1e1b4b',
  },
  categoryIcon: { fontSize: 22 },
  categoryLabel: { fontSize: 11, color: '#64748b', fontWeight: '500' },
  categoryLabelActive: { color: '#818cf8', fontWeight: '700' },

  // Split info
  splitPreview: {
    backgroundColor: '#1e1b4b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#312e81',
    padding: 14,
    flexDirection: 'row',
    gap: 10,
  },
  splitPreviewText: { color: '#94a3b8', fontSize: 13, lineHeight: 18, flex: 1 },

  // Save Btn
  saveBtn: {
    backgroundColor: '#6366f1',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 14,
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
