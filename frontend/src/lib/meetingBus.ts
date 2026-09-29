// Opens the meeting editor (hosted once, in AppLayout) from anywhere: an
// existing meeting by id, or a new one, optionally for a customer.
export type MeetingTarget = { id: string } | { companyId?: string; lenderId?: string };
type Listener = (t: MeetingTarget) => void;
let listener: Listener | null = null;

export function openMeeting(t: MeetingTarget = {}) {
  listener?.(t);
}

export function setMeetingOpener(fn: Listener | null) {
  listener = fn;
}
