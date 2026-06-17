import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/authStore';
import { BalanceSummary, ActivityItem } from '../types';

// 1. Fetch dashboard aggregated summary
export function useDashboardSummary() {
  const { user } = useAuthStore();

  return useQuery({
    queryKey: ['dashboard-summary', user?.id],
    queryFn: async (): Promise<BalanceSummary> => {
      if (!user) {
        return { total_owed: 0, total_owing: 0, net: 0 };
      }

      // Fetch group memberships
      const { data: memberships, error: memberError } = await supabase
        .from('group_members')
        .select('group_id')
        .eq('user_id', user.id);

      if (memberError) throw memberError;
      if (!memberships || memberships.length === 0) {
        return { total_owed: 0, total_owing: 0, net: 0 };
      }

      const groupIds = memberships.map((m) => m.group_id);

      // Fetch expenses paid by user
      const { data: expensesPaid } = await supabase
        .from('expenses')
        .select('group_id, amount')
        .eq('paid_by', user.id)
        .in('group_id', groupIds);

      // Fetch splits owed by user
      const { data: splitsOwed } = await supabase
        .from('expense_splits')
        .select('owed_amount, expenses!inner(group_id)')
        .eq('user_id', user.id)
        .in('expenses.group_id', groupIds);

      // Fetch settlements paid by user
      const { data: settlementsPaid } = await supabase
        .from('settlements')
        .select('group_id, amount')
        .eq('from_user', user.id)
        .in('group_id', groupIds);

      // Fetch settlements received by user
      const { data: settlementsReceived } = await supabase
        .from('settlements')
        .select('group_id, amount')
        .eq('to_user', user.id)
        .in('group_id', groupIds);

      // Calculate balance per group
      let totalOwed = 0;
      let totalOwing = 0;

      groupIds.forEach((groupId) => {
        const paid = (expensesPaid || [])
          .filter((e) => e.group_id === groupId)
          .reduce((sum, e) => sum + Number(e.amount), 0);

        const owed = (splitsOwed || [])
          .filter((s: any) => s.expenses.group_id === groupId)
          .reduce((sum, s) => sum + Number(s.owed_amount), 0);

        const setlPaid = (settlementsPaid || [])
          .filter((s) => s.group_id === groupId)
          .reduce((sum, s) => sum + Number(s.amount), 0);

        const setlRecv = (settlementsReceived || [])
          .filter((s) => s.group_id === groupId)
          .reduce((sum, s) => sum + Number(s.amount), 0);

        const balance = paid - owed + setlRecv - setlPaid;

        if (balance > 0) {
          totalOwed += balance;
        } else if (balance < 0) {
          totalOwing += Math.abs(balance);
        }
      });

      return {
        total_owed: Number(totalOwed.toFixed(2)),
        total_owing: Number(totalOwing.toFixed(2)),
        net: Number((totalOwed - totalOwing).toFixed(2)),
      };
    },
    enabled: !!user,
  });
}

// 2. Fetch recent activities (expenses & settlements combined)
export function useRecentActivity() {
  const { user } = useAuthStore();

  return useQuery({
    queryKey: ['recent-activities', user?.id],
    queryFn: async (): Promise<ActivityItem[]> => {
      if (!user) return [];

      // Fetch group memberships
      const { data: memberships, error: memberError } = await supabase
        .from('group_members')
        .select('group_id')
        .eq('user_id', user.id);

      if (memberError) throw memberError;
      if (!memberships || memberships.length === 0) return [];

      const groupIds = memberships.map((m) => m.group_id);

      // Fetch latest 10 expenses in those groups
      const { data: expenses, error: expenseError } = await supabase
        .from('expenses')
        .select('id, title, amount, currency, created_at, group:groups(name), payer:profiles(full_name)')
        .in('group_id', groupIds)
        .order('created_at', { ascending: false })
        .limit(10);

      if (expenseError) throw expenseError;

      // Fetch latest 10 settlements in those groups
      const { data: settlements, error: settlementError } = await supabase
        .from('settlements')
        .select('id, amount, currency, settled_at, group:groups(name), from_profile:profiles!settlements_from_user_fkey(full_name), to_profile:profiles!settlements_to_user_fkey(full_name)')
        .in('group_id', groupIds)
        .order('settled_at', { ascending: false })
        .limit(10);

      if (settlementError) throw settlementError;

      // Map expenses to ActivityItem type
      const expenseActivities: ActivityItem[] = (expenses || []).map((e: any) => ({
        id: e.id,
        type: 'expense',
        group_id: '',
        group_name: e.group?.name ?? 'Group',
        title: e.title,
        amount: Number(e.amount),
        currency: e.currency,
        actor_name: e.payer?.full_name ?? 'Someone',
        created_at: e.created_at,
      }));

      // Map settlements to ActivityItem type
      const settlementActivities: ActivityItem[] = (settlements || []).map((s: any) => ({
        id: s.id,
        type: 'settlement',
        group_id: '',
        group_name: s.group?.name ?? 'Group',
        title: '',
        amount: Number(s.amount),
        currency: s.currency,
        actor_name: s.from_profile?.full_name ?? 'Someone',
        created_at: s.settled_at,
      }));

      // Combine, sort descending by date, and slice to 10
      return [...expenseActivities, ...settlementActivities]
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 10);
    },
    enabled: !!user,
  });
}
