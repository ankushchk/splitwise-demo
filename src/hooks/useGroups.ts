import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/authStore';
import { Group, GroupMember, Expense, Settlement, GroupCategory } from '../types';

// Helper to generate a unique invite code
function generateInviteCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// 1. Fetch all groups the user is in
export function useGroups() {
  const { user } = useAuthStore();

  return useQuery({
    queryKey: ['groups', user?.id],
    queryFn: async (): Promise<Group[]> => {
      if (!user) return [];

      // Fetch group memberships
      const { data: memberships, error: memberError } = await supabase
        .from('group_members')
        .select('group_id, role, nickname')
        .eq('user_id', user.id);

      if (memberError) throw memberError;
      if (!memberships || memberships.length === 0) return [];

      const groupIds = memberships.map((m) => m.group_id);

      // Fetch group details
      const { data: groups, error: groupError } = await supabase
        .from('groups')
        .select('*')
        .in('id', groupIds);

      if (groupError) throw groupError;

      // Fetch balances for these groups to populate your_balance
      // We need expenses paid by user, splits owed by user, and settlements
      const { data: expensesPaid } = await supabase
        .from('expenses')
        .select('group_id, amount')
        .eq('paid_by', user.id)
        .in('group_id', groupIds);

      const { data: splitsOwed } = await supabase
        .from('expense_splits')
        .select('owed_amount, expenses!inner(group_id)')
        .eq('user_id', user.id)
        .in('expenses.group_id', groupIds);

      const { data: settlementsPaid } = await supabase
        .from('settlements')
        .select('group_id, amount')
        .eq('from_user', user.id)
        .in('group_id', groupIds);

      const { data: settlementsReceived } = await supabase
        .from('settlements')
        .select('group_id, amount')
        .eq('to_user', user.id)
        .in('group_id', groupIds);

      return (groups || []).map((g) => {
        // Calculate balance for this group
        const paid = (expensesPaid || [])
          .filter((e) => e.group_id === g.id)
          .reduce((sum, e) => sum + Number(e.amount), 0);

        const owed = (splitsOwed || [])
          .filter((s: any) => s.expenses.group_id === g.id)
          .reduce((sum, s) => sum + Number(s.owed_amount), 0);

        const setlPaid = (settlementsPaid || [])
          .filter((s) => s.group_id === g.id)
          .reduce((sum, s) => sum + Number(s.amount), 0);

        const setlRecv = (settlementsReceived || [])
          .filter((s) => s.group_id === g.id)
          .reduce((sum, s) => sum + Number(s.amount), 0);

        const balance = paid - owed + setlRecv - setlPaid;

        return {
          ...g,
          your_balance: Number(balance.toFixed(2)),
        } as Group;
      });
    },
    enabled: !!user,
  });
}

// 2. Fetch specific group details including members, expenses, settlements and balances
export function useGroupDetails(groupId: string) {
  const { user } = useAuthStore();

  return useQuery({
    queryKey: ['group-details', groupId],
    queryFn: async () => {
      if (!groupId) return null;

      // Fetch group metadata
      const { data: group, error: groupError } = await supabase
        .from('groups')
        .select('*')
        .eq('id', groupId)
        .single();

      if (groupError) throw groupError;

      // Fetch group members + profiles
      const { data: members, error: membersError } = await supabase
        .from('group_members')
        .select('*, profile:profiles(*)')
        .eq('group_id', groupId);

      if (membersError) throw membersError;

      // Fetch expenses
      const { data: expenses, error: expensesError } = await supabase
        .from('expenses')
        .select('*, payer:profiles(*)')
        .eq('group_id', groupId)
        .order('created_at', { ascending: false });

      if (expensesError) throw expensesError;

      // Fetch splits for those expenses
      const expenseIds = (expenses || []).map((e) => e.id);
      let splits: any[] = [];
      if (expenseIds.length > 0) {
        const { data: splitsData, error: splitsError } = await supabase
          .from('expense_splits')
          .select('*, profile:profiles(*)')
          .in('expense_id', expenseIds);
        if (splitsError) throw splitsError;
        splits = splitsData || [];
      }

      // Fetch settlements
      const { data: settlements, error: settlementsError } = await supabase
        .from('settlements')
        .select('*, from_profile:profiles!settlements_from_user_fkey(*), to_profile:profiles!settlements_to_user_fkey(*)')
        .eq('group_id', groupId)
        .order('settled_at', { ascending: false });

      if (settlementsError) throw settlementsError;

      // Compute ledger balance for each member
      const memberBalances = (members || []).map((m: any) => {
        const memberId = m.user_id;

        // Total paid by member
        const totalPaid = (expenses || [])
          .filter((e) => e.paid_by === memberId)
          .reduce((sum, e) => sum + Number(e.amount), 0);

        // Total share owed by member
        const totalOwed = splits
          .filter((s) => s.user_id === memberId)
          .reduce((sum, s) => sum + Number(s.owed_amount), 0);

        // Settlements paid by member
        const setlPaid = (settlements || [])
          .filter((s) => s.from_user === memberId)
          .reduce((sum, s) => sum + Number(s.amount), 0);

        // Settlements received by member
        const setlRecv = (settlements || [])
          .filter((s) => s.to_user === memberId)
          .reduce((sum, s) => sum + Number(s.amount), 0);

        const netBalance = totalPaid - totalOwed + setlRecv - setlPaid;

        return {
          ...m,
          net_balance: Number(netBalance.toFixed(2)),
        };
      });

      // Attach splits to expenses
      const expensesWithSplits = (expenses || []).map((e) => ({
        ...e,
        splits: splits.filter((s) => s.expense_id === e.id),
      }));

      return {
        group: group as Group,
        members: memberBalances,
        expenses: expensesWithSplits as Expense[],
        settlements: settlements as Settlement[],
      };
    },
    enabled: !!groupId && !!user,
  });
}

// 3. Create group mutation
export function useCreateGroup() {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();

  return useMutation({
    mutationFn: async ({ name, category, icon, currency }: {
      name: string;
      category: GroupCategory;
      icon: string;
      currency: string;
    }) => {
      if (!user) throw new Error('Not authenticated');

      const inviteCode = generateInviteCode();

      // Insert group
      const { data: group, error: groupError } = await supabase
        .from('groups')
        .insert({
          name,
          category,
          icon,
          invite_code: inviteCode,
          created_by: user.id,
          currency,
        })
        .select()
        .single();

      if (groupError) throw groupError;

      // Insert creator as admin member
      const { error: memberError } = await supabase
        .from('group_members')
        .insert({
          group_id: group.id,
          user_id: user.id,
          role: 'admin',
          is_guest: false,
        });

      if (memberError) throw memberError;

      return group as Group;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups', user?.id] });
    },
  });
}

// 4. Join group mutation (via invite code)
export function useJoinGroup() {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();

  return useMutation({
    mutationFn: async (inviteCode: string) => {
      if (!user) throw new Error('Not authenticated');

      const cleanedCode = inviteCode.trim().toUpperCase();

      // Find the group
      const { data: group, error: groupError } = await supabase
        .from('groups')
        .select('*')
        .eq('invite_code', cleanedCode)
        .single();

      if (groupError || !group) throw new Error('Group not found. Please check the invite code.');

      // Check if already a member
      const { data: existingMember } = await supabase
        .from('group_members')
        .select('*')
        .eq('group_id', group.id)
        .eq('user_id', user.id)
        .maybeSingle();

      if (existingMember) {
        throw new Error('You are already a member of this group!');
      }

      // Insert member
      const { error: memberError } = await supabase
        .from('group_members')
        .insert({
          group_id: group.id,
          user_id: user.id,
          role: 'member',
          is_guest: false,
        });

      if (memberError) throw memberError;

      return group as Group;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups', user?.id] });
    },
  });
}
