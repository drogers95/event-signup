export type SignupStatus = 'confirmed' | 'waitlisted' | 'cancelled';

export type EventSummary = {
  id: number;
  name: string;
  date: string; // 'YYYY-MM-DD'
  capacity: number;
  places_left: number;
  waitlist_count: number;
  /** People still waiting when sign-ups closed. */
  not_placed_count: number;
  /** The moment sign-ups close, in UTC. Null means when the event is over. */
  closes_at: string | null;
  /** Whether people can sign up. */
  is_open: boolean;
  /** Whether the event is over, after which nothing can change. */
  is_past: boolean;
};

export type Signup = {
  id: number;
  name: string;
  email_masked: string;
  status: SignupStatus;
};

export type EventDetail = EventSummary & { confirmed: Signup[]; waitlist: Signup[] };

// capacity is sent as typed: turning '' or 'abc' into a number here would hide the mistake
// from the server, which does the validation.
export type CreateEventInput = { name: string; date: string; capacity: string; closes_at: string | null };
export type SignUpInput = { name: string; email: string };
export type CancelResult = { cancelled: Signup; promoted: Signup | null };
// As typed, like CreateEventInput.
export type ChangeCapacityInput = { capacity: string };
export type ChangeCapacityResult = {
  event: EventSummary;
  promoted_count: number;
  moved_back_count: number;
};
