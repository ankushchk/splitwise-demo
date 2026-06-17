// ─── Auth ───────────────────────────────────────────────────────────────────

export type Profile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  created_at: string;
};

// ─── Groups ──────────────────────────────────────────────────────────────────

export type GroupCategory = "trip" | "home" | "event" | "other";

export type Group = {
  id: string;
  name: string;
  category: GroupCategory;
  icon: string;
  invite_code: string;
  created_by: string;
  currency: string;
  created_at: string;
  // Joined fields (optional, populated in queries)
  member_count?: number;
  your_balance?: number; // positive = owed to you, negative = you owe
};

export type GroupMember = {
  group_id: string;
  user_id: string;
  role: "admin" | "member";
  nickname: string | null;
  is_guest: boolean;
  joined_at: string;
  profile?: Profile;
};

// ─── Expenses ────────────────────────────────────────────────────────────────

export type SplitType = "equal" | "exact" | "percentage" | "shares";

export type ExpenseCategory =
  | "food"
  | "transport"
  | "accommodation"
  | "shopping"
  | "entertainment"
  | "utilities"
  | "health"
  | "other";

export type Expense = {
  id: string;
  group_id: string;
  paid_by: string;
  title: string;
  amount: number;
  currency: string;
  category: ExpenseCategory;
  split_type: SplitType;
  receipt_url: string | null;
  notes: string | null;
  sms_source: string | null;
  created_at: string;
  // Joined
  payer?: Profile;
  splits?: ExpenseSplit[];
};

export type ExpenseSplit = {
  id: string;
  expense_id: string;
  user_id: string;
  owed_amount: number;
  paid: boolean;
  profile?: Profile;
};

// ─── Settlements ─────────────────────────────────────────────────────────────

export type Settlement = {
  id: string;
  group_id: string;
  from_user: string;
  to_user: string;
  amount: number;
  currency: string;
  payment_method: "upi" | "cash" | "link" | null;
  payment_ref: string | null;
  proof_url: string | null;
  settled_at: string;
  from_profile?: Profile;
  to_profile?: Profile;
};

// ─── Dashboard ───────────────────────────────────────────────────────────────

export type BalanceSummary = {
  total_owed: number;   // others owe you
  total_owing: number;  // you owe others
  net: number;          // positive = net creditor
};

export type ActivityItem = {
  id: string;
  type: "expense" | "settlement";
  group_id: string;
  group_name: string;
  title: string;
  amount: number;
  currency: string;
  actor_name: string;
  created_at: string;
};

// ─── SMS ─────────────────────────────────────────────────────────────────────

export type SMSTransaction = {
  id: string;
  sender: string;
  body: string;
  receivedAt: Date;
  parsed?: {
    amount: number;
    merchant: string | null;
    type: "credit" | "debit";
  };
};

// ─── Navigation ──────────────────────────────────────────────────────────────

export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
};

export type AuthStackParamList = {
  Phone: undefined;
  OTP: { phone: string };
};

export type MainTabParamList = {
  Dashboard: undefined;
  Groups: undefined;
  AddExpense: undefined;
  SettleUp: undefined;
  Profile: undefined;
};

export type GroupsStackParamList = {
  GroupsList: undefined;
  GroupDetail: { groupId: string };
  CreateGroup: undefined;
  InviteMembers: { groupId: string; inviteCode: string };
};

export type ExpenseStackParamList = {
  AddExpense: { groupId?: string; smsBody?: string };
  ExpenseDetail: { expenseId: string };
};
