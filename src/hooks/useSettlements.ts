import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/authStore';

export type AddSettlementParams = {
  groupId: string;
  fromUser: string;
  toUser: string;
  amount: number;
  paymentMethod: 'upi' | 'cash' | 'link' | null;
  paymentRef: string | null;
};

export function useAddSettlement() {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();

  return useMutation({
    mutationFn: async (params: AddSettlementParams) => {
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('settlements')
        .insert({
          group_id: params.groupId,
          from_user: params.fromUser,
          to_user: params.toUser,
          amount: params.amount,
          payment_method: params.paymentMethod,
          payment_ref: params.paymentRef ? params.paymentRef.trim() : null,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['group-details', variables.groupId] });
      queryClient.invalidateQueries({ queryKey: ['groups', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['recent-activities', user?.id] });
    },
  });
}
