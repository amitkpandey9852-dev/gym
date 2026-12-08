import { useCallback, useEffect, useState } from 'react';
import { gymConfig } from '../config/gymConfig';
import { normalizeIndianPhone } from './enquiry';

export type MembershipPlanType = 'Monthly' | 'Quarterly' | 'Yearly';
export type FeeStatus = 'Paid' | 'Pending';
export type MembershipHealthStatus = 'Active' | 'Due Soon' | 'Expired';
export type ReviewModerationStatus = 'approved' | 'pending' | 'hidden';
export type EnquiryStatus = 'New' | 'Contacted';

export interface WorkoutDaySplit {
  day: string;
  focus: string;
  notes: string;
}

export interface GymMember {
  id: string;
  name: string;
  /** 10-digit normalized Indian mobile number; last 4 digits serve as member PIN. */
  phone: string;
  plan: MembershipPlanType;
  /** ISO date string YYYY-MM-DD */
  startDate: string;
  /** ISO date string YYYY-MM-DD */
  expiryDate: string;
  feeStatus: FeeStatus;
  trainer: string;
  workoutSplit: WorkoutDaySplit[];
}

export interface TrialEnquiryRecord {
  id: string;
  name: string;
  phone: string;
  preferredTime: string;
  planInterest?: string;
  createdAt: string;
  status: EnquiryStatus;
}

export interface MemberReviewRecord {
  id: string;
  name: string;
  rating: number;
  goal: string;
  message: string;
  status: ReviewModerationStatus;
  createdAt: string;
}

const STORAGE_KEYS = {
  members: 'tmg_members_v1',
  enquiries: 'tmg_enquiries_v1',
  reviews: 'tmg_reviews_v1',
  requireApproval: 'tmg_require_review_approval_v1',
} as const;

/** Formats a Date as YYYY-MM-DD in local time. */
export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Returns today's date offset by `deltaDays` as YYYY-MM-DD. */
function offsetIsoDate(deltaDays: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + deltaDays);
  return toIsoDate(d);
}

/** Adds `months` (1, 3, or 12) to an ISO date string and returns YYYY-MM-DD. */
export function addMonthsToIsoDate(isoDate: string, months: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
  date.setMonth(date.getMonth() + months);
  return toIsoDate(date);
}

/** Formats YYYY-MM-DD cleanly for display (e.g., "14 Feb 2026"). */
export function formatDisplayDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/** Maps a plan name to its month duration. */
export function getPlanMonths(plan: MembershipPlanType): number {
  if (plan === 'Yearly') return 12;
  if (plan === 'Quarterly') return 3;
  return 1;
}

/**
 * Computes remaining days until expiry and classifies status:
 * - Expired: < 0 days
 * - Due Soon: 0..7 days
 * - Active: > 7 days
 */
export function getMembershipStatus(expiryDate: string): {
  remainingDays: number;
  status: MembershipHealthStatus;
} {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [y, m, d] = expiryDate.split('-').map(Number);
  const expiry = new Date(y, (m || 1) - 1, d || 1);
  expiry.setHours(0, 0, 0, 0);

  const diffMs = expiry.getTime() - today.getTime();
  const remainingDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (remainingDays < 0) {
    return { remainingDays, status: 'Expired' };
  }
  if (remainingDays <= 7) {
    return { remainingDays, status: 'Due Soon' };
  }
  return { remainingDays, status: 'Active' };
}

/** Returns the 4-digit PIN derived from the last 4 digits of a member's phone. */
export function getMemberPin(phone: string): string {
  const clean = normalizeIndianPhone(phone);
  return clean.slice(-4);
}

/** Generates the next sequential Member ID (e.g., TMG-104). */
export function generateNextMemberId(existing: GymMember[]): string {
  const prefix = gymConfig.portal.memberIdPrefix;
  let maxNum = 100;
  for (const member of existing) {
    const match = member.id.match(/(\d+)$/);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return `${prefix}-${maxNum + 1}`;
}

/**
 * Default sample member accounts seeded on first load so both the Member Login
 * demo (ID: TMG-101, PIN: 0001) and Admin filter states work immediately.
 */
function createDefaultMembers(): GymMember[] {
  const baseSplit = gymConfig.portal.defaultWorkoutSplit;
  return [
    {
      id: 'TMG-101',
      name: 'Rahul Kumar (Demo)',
      phone: '9800000001',
      plan: 'Quarterly',
      startDate: offsetIsoDate(-36),
      expiryDate: offsetIsoDate(54),
      feeStatus: 'Paid',
      trainer: gymConfig.portal.defaultTrainer,
      workoutSplit: baseSplit,
    },
    {
      id: 'TMG-102',
      name: 'Rohit Singh',
      phone: '9800000002',
      plan: 'Monthly',
      startDate: offsetIsoDate(-25),
      expiryDate: offsetIsoDate(5),
      feeStatus: 'Pending',
      trainer: gymConfig.portal.defaultTrainer,
      workoutSplit: baseSplit,
    },
    {
      id: 'TMG-103',
      name: 'Ankit Verma',
      phone: '9800000003',
      plan: 'Monthly',
      startDate: offsetIsoDate(-38),
      expiryDate: offsetIsoDate(-8),
      feeStatus: 'Pending',
      trainer: gymConfig.portal.defaultTrainer,
      workoutSplit: baseSplit,
    },
  ];
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota/storage errors in restricted contexts
  }
}

/** Optional Supabase REST sync for member reviews when configured in gymConfig.ts. */
async function syncReviewToSupabase(review: MemberReviewRecord): Promise<void> {
  const { url, anonKey, reviewsTable } = gymConfig.portal.supabase;
  if (!url.trim() || !anonKey.trim()) return;

  try {
    const baseUrl = url.replace(/\/+$/, '');
    await fetch(`${baseUrl}/rest/v1/${reviewsTable}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        id: review.id,
        name: review.name,
        rating: review.rating,
        goal: review.goal,
        message: review.message,
        status: review.status,
        created_at: review.createdAt,
      }),
    });
  } catch {
    // localStorage remains the resilient primary store if network/Supabase fails
  }
}

async function fetchReviewsFromSupabase(): Promise<MemberReviewRecord[] | null> {
  const { url, anonKey, reviewsTable } = gymConfig.portal.supabase;
  if (!url.trim() || !anonKey.trim()) return null;

  try {
    const baseUrl = url.replace(/\/+$/, '');
    const res = await fetch(
      `${baseUrl}/rest/v1/${reviewsTable}?select=*&order=created_at.desc`,
      {
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
        },
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      id: string;
      name: string;
      rating: number;
      goal: string;
      message: string;
      status: ReviewModerationStatus;
      created_at: string;
    }>;
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      rating: row.rating,
      goal: row.goal,
      message: row.message,
      status: row.status,
      createdAt: row.created_at,
    }));
  } catch {
    return null;
  }
}

/**
 * Central reactive store backed by localStorage (plus optional Supabase sync
 * for reviews) powering the Feedback section, Member Portal, and Admin Panel.
 */
export function useGymStore() {
  const [members, setMembers] = useState<GymMember[]>(() => {
    const stored = readStorage<GymMember[] | null>(STORAGE_KEYS.members, null);
    if (stored && Array.isArray(stored) && stored.length > 0) {
      return stored;
    }
    const defaults = createDefaultMembers();
    writeStorage(STORAGE_KEYS.members, defaults);
    return defaults;
  });

  const [enquiries, setEnquiries] = useState<TrialEnquiryRecord[]>(() =>
    readStorage<TrialEnquiryRecord[]>(STORAGE_KEYS.enquiries, [])
  );

  const [reviews, setReviews] = useState<MemberReviewRecord[]>(() =>
    readStorage<MemberReviewRecord[]>(STORAGE_KEYS.reviews, [])
  );

  const [requireReviewApproval, setRequireReviewApprovalState] = useState<boolean>(
    () =>
      readStorage<boolean>(
        STORAGE_KEYS.requireApproval,
        gymConfig.portal.requireReviewApproval
      )
  );

  // Sync reviews from optional Supabase table on mount if configured
  useEffect(() => {
    let active = true;
    fetchReviewsFromSupabase().then((remoteReviews) => {
      if (!active || !remoteReviews) return;
      setReviews(remoteReviews);
      writeStorage(STORAGE_KEYS.reviews, remoteReviews);
    });
    return () => {
      active = false;
    };
  }, []);

  const persistMembers = useCallback(
    (updater: (prev: GymMember[]) => GymMember[]) => {
      setMembers((prev) => {
        const next = updater(prev);
        writeStorage(STORAGE_KEYS.members, next);
        return next;
      });
    },
    []
  );

  const addMember = useCallback(
    (input: {
      name: string;
      phone: string;
      plan: MembershipPlanType;
      startDate: string;
      feeStatus: FeeStatus;
      trainer: string;
    }): GymMember => {
      const cleanPhone = normalizeIndianPhone(input.phone);
      const months = getPlanMonths(input.plan);
      const expiryDate = addMonthsToIsoDate(input.startDate, months);

      let created: GymMember | null = null;
      persistMembers((prev) => {
        const newMember: GymMember = {
          id: generateNextMemberId(prev),
          name: input.name.trim(),
          phone: cleanPhone,
          plan: input.plan,
          startDate: input.startDate,
          expiryDate,
          feeStatus: input.feeStatus,
          trainer: input.trainer.trim() || gymConfig.portal.defaultTrainer,
          workoutSplit: gymConfig.portal.defaultWorkoutSplit,
        };
        created = newMember;
        return [newMember, ...prev];
      });

      return (
        created ?? {
          id: generateNextMemberId(members),
          name: input.name.trim(),
          phone: cleanPhone,
          plan: input.plan,
          startDate: input.startDate,
          expiryDate,
          feeStatus: input.feeStatus,
          trainer: input.trainer.trim() || gymConfig.portal.defaultTrainer,
          workoutSplit: gymConfig.portal.defaultWorkoutSplit,
        }
      );
    },
    [members, persistMembers]
  );

  const updateMember = useCallback(
    (id: string, patch: Partial<Omit<GymMember, 'id'>>) => {
      persistMembers((prev) =>
        prev.map((m) =>
          m.id === id
            ? {
                ...m,
                ...patch,
                phone: patch.phone ? normalizeIndianPhone(patch.phone) : m.phone,
              }
            : m
        )
      );
    },
    [persistMembers]
  );

  const renewMember = useCallback(
    (id: string, months: 1 | 3 | 12) => {
      const plan: MembershipPlanType =
        months === 12 ? 'Yearly' : months === 3 ? 'Quarterly' : 'Monthly';
      const todayIso = toIsoDate(new Date());

      persistMembers((prev) =>
        prev.map((m) => {
          if (m.id !== id) return m;
          const { remainingDays } = getMembershipStatus(m.expiryDate);
          const baseDate = remainingDays >= 0 ? m.expiryDate : todayIso;
          const nextExpiry = addMonthsToIsoDate(baseDate, months);
          return {
            ...m,
            plan,
            startDate: remainingDays < 0 ? todayIso : m.startDate,
            expiryDate: nextExpiry,
            feeStatus: 'Paid',
          };
        })
      );
    },
    [persistMembers]
  );

  const toggleMemberFeeStatus = useCallback(
    (id: string) => {
      persistMembers((prev) =>
        prev.map((m) =>
          m.id === id
            ? { ...m, feeStatus: m.feeStatus === 'Paid' ? 'Pending' : 'Paid' }
            : m
        )
      );
    },
    [persistMembers]
  );

  const deleteMember = useCallback(
    (id: string) => {
      persistMembers((prev) => prev.filter((m) => m.id !== id));
    },
    [persistMembers]
  );

  const authenticateMember = useCallback(
    (identifier: string, pin: string): GymMember | null => {
      const trimmedId = identifier.trim().toUpperCase();
      const cleanPhone = normalizeIndianPhone(identifier);
      const cleanPin = pin.replace(/\D/g, '').trim();

      if (!trimmedId || cleanPin.length !== 4) return null;

      return (
        members.find((m) => {
          const idMatches = m.id.toUpperCase() === trimmedId;
          const phoneMatches = cleanPhone.length === 10 && m.phone === cleanPhone;
          const pinMatches = getMemberPin(m.phone) === cleanPin;
          return (idMatches || phoneMatches) && pinMatches;
        }) ?? null
      );
    },
    [members]
  );

  const addEnquiry = useCallback(
    (input: {
      name: string;
      phone: string;
      preferredTime: string;
      planInterest?: string;
    }) => {
      const record: TrialEnquiryRecord = {
        id: `ENQ-${Date.now().toString(36).toUpperCase()}`,
        name: input.name.trim(),
        phone: normalizeIndianPhone(input.phone),
        preferredTime: input.preferredTime,
        planInterest: input.planInterest,
        createdAt: new Date().toISOString(),
        status: 'New',
      };
      setEnquiries((prev) => {
        const next = [record, ...prev];
        writeStorage(STORAGE_KEYS.enquiries, next);
        return next;
      });
      return record;
    },
    []
  );

  const toggleEnquiryStatus = useCallback((id: string) => {
    setEnquiries((prev) => {
      const next: TrialEnquiryRecord[] = prev.map((e) =>
        e.id === id
          ? { ...e, status: e.status === 'New' ? 'Contacted' : 'New' }
          : e
      );
      writeStorage(STORAGE_KEYS.enquiries, next);
      return next;
    });
  }, []);

  const deleteEnquiry = useCallback((id: string) => {
    setEnquiries((prev) => {
      const next = prev.filter((e) => e.id !== id);
      writeStorage(STORAGE_KEYS.enquiries, next);
      return next;
    });
  }, []);

  const submitReview = useCallback(
    (input: {
      name: string;
      rating: number;
      goal: string;
      message: string;
    }): MemberReviewRecord => {
      const record: MemberReviewRecord = {
        id: `REV-${Date.now().toString(36).toUpperCase()}`,
        name: input.name.trim(),
        rating: Math.max(1, Math.min(5, Math.round(input.rating))),
        goal: input.goal.trim(),
        message: input.message.trim(),
        status: requireReviewApproval ? 'pending' : 'approved',
        createdAt: new Date().toISOString(),
      };
      setReviews((prev) => {
        const next = [record, ...prev];
        writeStorage(STORAGE_KEYS.reviews, next);
        return next;
      });
      void syncReviewToSupabase(record);
      return record;
    },
    [requireReviewApproval]
  );

  const updateReviewStatus = useCallback(
    (id: string, status: ReviewModerationStatus) => {
      setReviews((prev) => {
        const next = prev.map((r) => (r.id === id ? { ...r, status } : r));
        writeStorage(STORAGE_KEYS.reviews, next);
        return next;
      });
    },
    []
  );

  const deleteReview = useCallback((id: string) => {
    setReviews((prev) => {
      const next = prev.filter((r) => r.id !== id);
      writeStorage(STORAGE_KEYS.reviews, next);
      return next;
    });
  }, []);

  const setRequireReviewApproval = useCallback((nextValue: boolean) => {
    setRequireReviewApprovalState(nextValue);
    writeStorage(STORAGE_KEYS.requireApproval, nextValue);
  }, []);

  return {
    members,
    enquiries,
    reviews,
    requireReviewApproval,
    addMember,
    updateMember,
    renewMember,
    toggleMemberFeeStatus,
    deleteMember,
    authenticateMember,
    addEnquiry,
    toggleEnquiryStatus,
    deleteEnquiry,
    submitReview,
    updateReviewStatus,
    deleteReview,
    setRequireReviewApproval,
  };
}

export type GymStore = ReturnType<typeof useGymStore>;
