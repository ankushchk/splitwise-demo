import React, { useState } from 'react';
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
import { useCreateGroup } from '../../hooks/useGroups';
import { GroupCategory } from '../../types';

const CATEGORIES: { label: string; value: GroupCategory; defaultIcon: string }[] = [
  { label: 'Trip', value: 'trip', defaultIcon: '🏖️' },
  { label: 'Home', value: 'home', defaultIcon: '🏠' },
  { label: 'Event', value: 'event', defaultIcon: '🍱' },
  { label: 'Other', value: 'other', defaultIcon: '💸' },
];

const EMOJIS = ['🏖️', '🏠', '🍱', '💸', '✈️', '🍔', '🛒', '🎮', '🚗', '🍻', '🍿', '💡'];

export default function CreateGroupScreen({ navigation }: any) {
  const createMutation = useCreateGroup();

  const [name, setName] = useState('');
  const [category, setCategory] = useState<GroupCategory>('other');
  const [icon, setIcon] = useState('💸');
  const [currency, setCurrency] = useState('INR');

  const handleCategoryChange = (cat: GroupCategory) => {
    setCategory(cat);
    const matched = CATEGORIES.find((c) => c.value === cat);
    if (matched) setIcon(matched.defaultIcon);
  };

  const handleCreate = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Please enter a group name.');
      return;
    }

    try {
      const group = await createMutation.mutateAsync({
        name: name.trim(),
        category,
        icon,
        currency,
      });

      // Navigate to detail page of new group
      navigation.replace('GroupDetail', { groupId: group.id });
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to create group.');
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#6366f1" />
        </TouchableOpacity>
        <Text style={styles.title}>New Group</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Icon Preview */}
        <View style={styles.previewContainer}>
          <View style={styles.iconCircle}>
            <Text style={styles.previewIcon}>{icon}</Text>
          </View>
          <Text style={styles.previewLabel}>Tap below to change icon</Text>
        </View>

        {/* Form Inputs */}
        <View style={styles.form}>
          {/* Group Name */}
          <Text style={styles.label}>Group Name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="e.g. Flatmates, Goa 2026"
            placeholderTextColor="#475569"
            maxLength={30}
          />

          {/* Category Selector */}
          <Text style={styles.label}>Category</Text>
          <View style={styles.categoryRow}>
            {CATEGORIES.map((cat) => {
              const selected = category === cat.value;
              return (
                <TouchableOpacity
                  key={cat.value}
                  style={[styles.categoryBtn, selected && styles.categoryBtnActive]}
                  onPress={() => handleCategoryChange(cat.value)}
                >
                  <Text style={[styles.categoryBtnText, selected && styles.categoryBtnTextActive]}>
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Icon Selector */}
          <Text style={styles.label}>Choose Icon</Text>
          <View style={styles.emojiRow}>
            {EMOJIS.map((emoji) => {
              const selected = icon === emoji;
              return (
                <TouchableOpacity
                  key={emoji}
                  style={[styles.emojiBtn, selected && styles.emojiBtnActive]}
                  onPress={() => setIcon(emoji)}
                >
                  <Text style={styles.emojiText}>{emoji}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Currency (Default INR) */}
          <Text style={styles.label}>Default Currency</Text>
          <View style={styles.currencyInputRow}>
            <Text style={styles.currencyPrefix}>🇮🇳</Text>
            <TextInput
              style={styles.currencyInput}
              value={currency}
              onChangeText={setCurrency}
              placeholder="INR"
              placeholderTextColor="#475569"
              autoCapitalize="characters"
              maxLength={3}
            />
          </View>

          {/* Create Button */}
          <TouchableOpacity
            style={[styles.button, createMutation.isPending && styles.buttonDisabled]}
            onPress={handleCreate}
            disabled={createMutation.isPending}
            activeOpacity={0.85}
          >
            {createMutation.isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Create Group</Text>
            )}
          </TouchableOpacity>
        </View>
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
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 18, fontWeight: '700', color: '#f8fafc' },

  content: { flex: 1 },
  scrollContent: { padding: 24 },

  previewContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#1e293b',
    borderWidth: 1.5,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  previewIcon: { fontSize: 40 },
  previewLabel: { fontSize: 12, color: '#64748b' },

  form: { gap: 16 },
  label: { fontSize: 13, fontWeight: '600', color: '#94a3b8', letterSpacing: 0.5 },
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

  categoryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  categoryBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
  },
  categoryBtnActive: {
    backgroundColor: '#6366f1',
    borderColor: '#6366f1',
  },
  categoryBtnText: { color: '#94a3b8', fontSize: 13, fontWeight: '600' },
  categoryBtnTextActive: { color: '#fff' },

  emojiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  emojiBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#1e293b',
    borderWidth: 1.5,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiBtnActive: {
    borderColor: '#6366f1',
    backgroundColor: '#1e1b4b',
  },
  emojiText: { fontSize: 22 },

  currencyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    overflow: 'hidden',
  },
  currencyPrefix: {
    fontSize: 20,
    paddingHorizontal: 16,
    borderRightWidth: 1,
    borderRightColor: '#334155',
  },
  currencyInput: {
    flex: 1,
    color: '#f8fafc',
    fontSize: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontWeight: '600',
  },

  button: {
    backgroundColor: '#6366f1',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 16,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
