import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/authStore';
import { SplitType, ExpenseCategory } from '../types';

export type AddExpenseParams = {
  groupId: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  splitType: SplitType;
  notes: string | null;
  smsSource: string | null;
  splits: {
    userId: string;
    owedAmount: number;
  }[];
};

export function useAddExpense() {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();

  return useMutation({
    mutationFn: async (params: AddExpenseParams) => {
      if (!user) throw new Error('Not authenticated');

      // 1. Insert the main expense entry
      const { data: expense, error: expenseError } = await supabase
        .from('expenses')
        .insert({
          group_id: params.groupId,
          paid_by: user.id,
          title: params.title.trim(),
          amount: params.amount,
          category: params.category,
          split_type: params.splitType,
          notes: params.notes ? params.notes.trim() : null,
          sms_source: params.smsSource,
        })
        .select()
        .single();

      if (expenseError) throw expenseError;

      // 2. Insert the corresponding split records
      const splitRows = params.splits.map((s) => ({
        expense_id: expense.id,
        user_id: s.userId,
        owed_amount: s.owedAmount,
        paid: false,
      }));

      const { error: splitError } = await supabase
        .from('expense_splits')
        .insert(splitRows);

      if (splitError) {
        // Rollback the expense row manually if splits fail (since no transaction in REST API easily)
        await supabase.from('expenses').delete().eq('id', expense.id);
        throw splitError;
      }

      return expense;
    },
    onSuccess: (_, variables) => {
      // Invalidate target queries
      queryClient.invalidateQueries({ queryKey: ['group-details', variables.groupId] });
      queryClient.invalidateQueries({ queryKey: ['groups', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['recent-activities', user?.id] });
    },
  });
}
