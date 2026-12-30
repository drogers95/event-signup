export type SignupStatus = 'confirmed' | 'waitlisted' | 'cancelled';

export type EventSummary = {
  id: number;
  name: string;
  date: string; // 'YYYY-MM-DD'
  capacity: number;
  places_left: number;
  waitlist_count: number;
  is_open: boolean;
};

export type Signup = {
  id: number;
  name: string;
  email_masked: string;
  status: SignupStatus;
};

export type EventDetail = EventSummary & { confirmed: Signup[]; waitlist: Signup[] };

export type CreateEventInput = { name: string; date: string; capacity: number };
export type SignUpInput = { name: string; email: string };
export type CancelResult = { cancelled: Signup; promoted: Signup | null };
