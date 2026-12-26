import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { BirthInput } from './types';

export interface SavedBirthProfile {
  id: string;
  ownerId: string;
  fullName: string;
  birthDate: string;
  birthTime: string;
  placeName: string;
  latitude: number;
  longitude: number;
  ianaTimezone: string;
  ayanamsa: string;
  nodeType: string;
  createdAt: string;
}

export interface TrackedRemedyPlan {
  id: string;
  ownerId: string;
  planet: string;
  category: string;
  tradition: string;
  title: string;
  instructions: string;
  safetyNote: string;
  startDate: string;
  targetDays: number;
  completedDays: number;
  lastCheckInDate: string;
  status: 'ACTIVE' | 'COMPLETED';
  createdAt: string;
}

export interface SavedMatchmaking {
  id: string;
  ownerId: string;
  partnerAName: string;
  partnerBName: string;
  totalScore: number;
  verdict: string;
  summary: string;
  createdAt: string;
}

export function subscribeBirthProfiles(
  uid: string,
  onData: (rows: SavedBirthProfile[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'birth_profiles'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<SavedBirthProfile, 'id'>) }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(rows);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'birth_profiles'),
  );
}

export async function createBirthProfileDoc(uid: string, form: BirthInput): Promise<void> {
  const payload = {
    ownerId: uid,
    fullName: (form.full_name || 'Saved Chart').trim().slice(0, 120),
    birthDate: form.birth_date,
    birthTime: form.birth_time.slice(0, 8),
    placeName: form.place_name.slice(0, 160),
    latitude: Number(form.latitude),
    longitude: Number(form.longitude),
    ianaTimezone: form.iana_timezone.slice(0, 80),
    ayanamsa: form.ayanamsa.slice(0, 40),
    nodeType: form.node_type.slice(0, 20),
    createdAt: new Date().toISOString(),
  };
  try {
    await addDoc(collection(db, 'birth_profiles'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'birth_profiles');
  }
}

export async function removeBirthProfileDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'birth_profiles', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `birth_profiles/${id}`);
  }
}

export function subscribeRemedyPlans(
  uid: string,
  onData: (rows: TrackedRemedyPlan[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'remedy_plans'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<TrackedRemedyPlan, 'id'>) }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(rows);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'remedy_plans'),
  );
}

export async function createRemedyPlanDoc(
  uid: string,
  rem: { planet: string; category: string; tradition: string; title: string; instructions: string; safety_note: string },
): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  const payload = {
    ownerId: uid,
    planet: rem.planet.slice(0, 20),
    category: rem.category.slice(0, 40),
    tradition: rem.tradition.slice(0, 30),
    title: rem.title.slice(0, 180),
    instructions: rem.instructions.slice(0, 1000),
    safetyNote: (rem.safety_note || '').slice(0, 400),
    startDate: today,
    targetDays: 40,
    completedDays: 0,
    lastCheckInDate: '',
    status: 'ACTIVE',
    createdAt: new Date().toISOString(),
  };
  try {
    await addDoc(collection(db, 'remedy_plans'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'remedy_plans');
  }
}

export async function checkInRemedyPlanDoc(plan: TrackedRemedyPlan): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  if (plan.lastCheckInDate === today || plan.status === 'COMPLETED') return;
  const nextCount = Math.min(plan.targetDays, plan.completedDays + 1);
  const nextStatus = nextCount >= plan.targetDays ? 'COMPLETED' : 'ACTIVE';
  try {
    await updateDoc(doc(db, 'remedy_plans', plan.id), {
      completedDays: nextCount,
      lastCheckInDate: today,
      status: nextStatus,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `remedy_plans/${plan.id}`);
  }
}

export async function removeRemedyPlanDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'remedy_plans', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `remedy_plans/${id}`);
  }
}

export function subscribeMatchmakingRecords(
  uid: string,
  onData: (rows: SavedMatchmaking[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'matchmaking_records'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<SavedMatchmaking, 'id'>) }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(rows);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'matchmaking_records'),
  );
}

export async function createMatchmakingRecordDoc(
  uid: string,
  data: { partnerAName: string; partnerBName: string; totalScore: number; verdict: string; summary: string },
): Promise<void> {
  const payload = {
    ownerId: uid,
    partnerAName: data.partnerAName.slice(0, 120),
    partnerBName: data.partnerBName.slice(0, 120),
    totalScore: Number(data.totalScore),
    verdict: data.verdict.slice(0, 160),
    summary: data.summary.slice(0, 400),
    createdAt: new Date().toISOString(),
  };
  try {
    await addDoc(collection(db, 'matchmaking_records'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'matchmaking_records');
  }
}
