import { create } from 'zustand';
import { SMSTransaction } from '../types';

type SMSState = {
  messages: SMSTransaction[];
  unreadCount: number;
  addMessage: (msg: SMSTransaction) => void;
  markAllRead: () => void;
  dismissMessage: (id: string) => void;
};

// Simple SMS amount/merchant parser
function parseSMS(body: string): SMSTransaction['parsed'] | undefined {
  // Detect credit/debit keywords
  const isCredit = /credited|received|deposited/i.test(body);
  const isDebit = /debited|spent|paid|purchase|deducted/i.test(body);

  if (!isCredit && !isDebit) return undefined;

  // Extract amount — handles ₹, Rs, INR, commas
  const amountMatch = body.match(/(?:Rs\.?|₹|INR)\s*([\d,]+(?:\.\d{1,2})?)/i);
  const amount = amountMatch
    ? parseFloat(amountMatch[1].replace(/,/g, ''))
    : null;

  if (!amount) return undefined;

  // Try to extract merchant name (text after "at" or "to")
  const merchantMatch = body.match(/(?:at|to|from)\s+([A-Za-z0-9 &'-]{3,30})/i);
  const merchant = merchantMatch ? merchantMatch[1].trim() : null;

  return {
    amount,
    merchant,
    type: isCredit ? 'credit' : 'debit',
  };
}

export const useSMSStore = create<SMSState>((set) => ({
  messages: [],
  unreadCount: 0,

  addMessage: (msg) => {
    const parsed = parseSMS(msg.body);
    const enriched: SMSTransaction = { ...msg, parsed };
    set((state) => ({
      messages: [enriched, ...state.messages].slice(0, 100), // keep last 100
      unreadCount: state.unreadCount + 1,
    }));
  },

  markAllRead: () => set({ unreadCount: 0 }),

  dismissMessage: (id) =>
    set((state) => ({
      messages: state.messages.filter((m) => m.id !== id),
    })),
}));
