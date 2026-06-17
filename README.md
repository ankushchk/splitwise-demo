# SplitSmart 💸

SplitSmart is a premium React Native (Expo) mobile application designed for splitting expenses with friends. It integrates a **live Supabase backend** (Authentication, PostgreSQL, Row-Level Security) and features **automatic bank transaction detection from SMS notifications**.

---

## 🚀 Key Features

1. **Phone Authentication (OTP):** Secure phone number signup and login using Supabase Auth. Includes a developer convenience auto-fill for testing with zero Twilio credit consumption.
2. **Automated SMS Expense Detection:**
   * On Android, SplitSmart requests permissions to intercept incoming bank SMS notifications.
   * A custom regex parser extracts the **amount**, **merchant (description)**, and **transaction type (credit/debit)**.
   * A notification banner appears on the dashboard enabling a **one-tap expense creation** pre-populating the form, with the raw SMS saved in the notes.
3. **Group Management:** 
   * Create groups with customized emojis, categories (Trip, Home, Event, Other), and currencies.
   * Invite friends using a unique 6-character alphanumeric **Invite Code**.
4. **Smart Expense Splitting:** Log expenses in groups with auto-calculated equal splits.
5. **Settle Up (Debt Simplification):** Resolves group ledgers and runs a debt simplification algorithm to compute the minimal transactions needed to clear all group balances.

---

## 🛠️ Technology Stack

| Layer | Choice |
|---|---|
| **Mobile Framework** | React Native + Expo SDK 56 (Custom Development Client) |
| **Backend** | Supabase (Authentication, PostgreSQL Database, Row-Level Security) |
| **Server State Management** | TanStack React Query v5 |
| **Local State Management** | Zustand |
| **Navigation** | React Navigation v7 (Stack Navigators + Custom Center FAB Tabs) |
| **SMS Reading Module** | `@maniac-tech/react-native-expo-read-sms` (Native Java module) |

---

## 📁 Project Structure

```text
SplitSmart/
├── src/
│   ├── lib/
│   │   └── supabase.ts          # Supabase client initialization
│   ├── store/
│   │   ├── authStore.ts         # User session & profile store
│   │   └── smsStore.ts          # Inbox message parsing & storing
│   ├── hooks/
│   │   ├── useGroups.ts         # Groups CRUD, Invite join, Member balance ledger query
│   │   ├── useExpenses.ts       # Expense query and splits insertion mutation
│   │   ├── useSettlements.ts    # Settlement payment logging mutation
│   │   └── useDashboard.ts      # Net balances aggregation, recent activities feed
│   ├── navigation/
│   │   ├── RootNavigator.tsx    # Auth vs Main (Nested Stack) routing
│   │   ├── AuthStack.tsx        # Phone & OTP flow stack
│   │   └── MainTabs.tsx         # Dashboard, Groups list, Settle, Profile Bottom Tab Navigator
│   ├── screens/
│   │   ├── auth/
│   │   │   ├── PhoneScreen.tsx  # Pre-fills developer test number in DEV
│   │   │   └── OTPScreen.tsx    # Pre-fills developer code in DEV
│   │   ├── dashboard/
│   │   │   └── DashboardScreen.tsx # Balance card, SMS banners, action feeds
│   │   ├── groups/
│   │   │   ├── GroupsScreen.tsx     # Joining/listing groups
│   │   │   ├── GroupDetailScreen.tsx# Balances grid, invite code, group expense feed
│   │   │   └── CreateGroupScreen.tsx# Name/Icon picker form
│   │   ├── expenses/
│   │   │   └── AddExpenseScreen.tsx # Split overview form & SMS auto-fill loading
│   │   ├── settle/
│   │   │   └── SettleUpScreen.tsx   # Debt list pay/receive action router
│   │   └── profile/
│   │       └── ProfileScreen.tsx    # Signout options
│   └── types/
│       └── index.ts             # Global typescript definitions
├── App.tsx                      # Tree wrappers & SMS bootstrap listener
├── app.json                     # Permissions & plugins configuration
├── babel.config.js              # Preset-expo & Reanimated babel plugins
├── package.json                 # Dependency list
└── tsconfig.json                # Strict TypeScript configuration
```

---

## 🔧 Installation & Database Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Database SQL Configuration
Execute the following script in the **Supabase Dashboard → SQL Editor** to create the tables, RLS permissions, and triggers (including the helper function to avoid infinite RLS policy recursion):

```sql
-- 1. Profiles Table
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  avatar_url text,
  phone text unique,
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;
create policy "Allow public read access to profiles" on public.profiles for select using (true);
create policy "Allow users to update their own profile" on public.profiles for update using (auth.uid() = id);

-- 2. Groups Table
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text default 'other',
  icon text default '💰',
  invite_code text unique not null,
  created_by uuid references public.profiles(id) on delete set null,
  currency text default 'INR',
  created_at timestamptz default now()
);

alter table public.groups enable row level security;

-- 3. Group Members Table
create table public.group_members (
  group_id uuid references public.groups(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  role text default 'member',
  nickname text,
  is_guest boolean default false,
  joined_at timestamptz default now(),
  primary key (group_id, user_id)
);

alter table public.group_members enable row level security;

-- Security Definer Helper (Prevents Infinite RLS Loops)
create or replace function public.is_group_member(group_id uuid, user_id uuid)
returns boolean as $$
begin
  return exists (
    select 1 from public.group_members gm
    where gm.group_id = $1 and gm.user_id = $2
  );
end;
$$ language plpgsql security definer;

-- Non-recursive Group SELECT Policy
create policy "View groups" on public.groups
  for select using (
    public.is_group_member(id, auth.uid())
    or
    created_by = auth.uid()
  );

create policy "Create groups" on public.groups
  for insert with check (auth.uid() = created_by);

-- Member policies
create policy "View group members" on public.group_members
  for select using (public.is_group_member(group_id, auth.uid()));

create policy "Join or add group members" on public.group_members
  for insert with check (
    auth.uid() = user_id
    or
    public.is_group_member(group_id, auth.uid())
  );

-- 4. Expenses Table
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references public.groups(id) on delete cascade,
  paid_by uuid references public.profiles(id) on delete set null,
  title text not null,
  amount numeric(12, 2) not null,
  currency text default 'INR',
  category text default 'other',
  split_type text default 'equal',
  receipt_url text,
  notes text,
  sms_source text,
  created_at timestamptz default now()
);

alter table public.expenses enable row level security;
create policy "View expenses" on public.expenses for select using (public.is_group_member(group_id, auth.uid()));
create policy "Add expenses" on public.expenses for insert with check (public.is_group_member(group_id, auth.uid()));

-- 5. Expense Splits Table
create table public.expense_splits (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid references public.expenses(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  owed_amount numeric(12, 2) not null,
  paid boolean default false
);

alter table public.expense_splits enable row level security;
create policy "View splits" on public.expense_splits for select using (
  exists (
    select 1 from public.expenses e
    where e.id = expense_id and public.is_group_member(e.group_id, auth.uid())
  )
);
create policy "Insert splits" on public.expense_splits for insert with check (
  exists (
    select 1 from public.expenses e
    where e.id = expense_id and public.is_group_member(e.group_id, auth.uid())
  )
);

-- 6. Settlements Table
create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references public.groups(id) on delete cascade,
  from_user uuid references public.profiles(id) on delete set null,
  to_user uuid references public.profiles(id) on delete set null,
  amount numeric(12, 2) not null,
  currency text default 'INR',
  payment_method text,
  payment_ref text,
  proof_url text,
  settled_at timestamptz default now()
);

alter table public.settlements enable row level security;
create policy "View settlements" on public.settlements for select using (public.is_group_member(group_id, auth.uid()));
create policy "Insert settlements" on public.settlements for insert with check (public.is_group_member(group_id, auth.uid()));

-- 7. Trigger: Auto-create Profile on phone auth signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, phone, full_name, avatar_url)
  values (
    new.id,
    new.phone,
    coalesce(new.raw_user_meta_data->>'full_name', 'User ' || substring(new.id::text, 1, 4)),
    coalesce(new.raw_user_meta_data->>'avatar_url', '')
  );
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
```

### 3. Credit-Free Development Mode Configuration
To speed up testing and prevent Twilio costs:
1. Go to your **Supabase Dashboard → Authentication → Providers → Phone**.
2. Enable **Phone Provider**.
3. Under **Test Phone Numbers**, add:
   * **Phone Number:** `+9898989898989`
   * **Verification Code:** `121212`
4. When you start the application in development (`__DEV__`), these details will auto-fill on the Phone and OTP login screens. Tap **Send OTP** and **Verify & Continue** to instantly bypass auth.

---

## 📱 Running the Application

### 1. Build the Custom APK (EAS Client)
Because SplitSmart contains native Android Java code for reading SMS text, you **cannot** run this inside standard Expo Go. You must use the development client APK container:
```bash
npx eas-cli build --profile development --platform android
```

### 2. Run the Metro Bundler
Start the development bundler locally:
```bash
npx expo start --dev-client
```

### 3. Connect the App
Install the compiled APK on your Android device. Open the app, and connect it to your local Metro instance (both devices must be on the same Wi-Fi network) by typing in your server IP (e.g., `exp://<your-mac-ip>:8081`). 

Enjoy live-reloaded split expense testing! 🚀
