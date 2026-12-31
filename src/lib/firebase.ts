import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  initializeAuth,
  inMemoryPersistence,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  DebtFormInput,
  DebtStatus,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  SavingsGoalFormInput,
  SCHEMA_LIMITS,
  TransactionFormInput,
  UserProfile,
} from '../types';
import { makeCategoryDocId } from '../utils/format';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
function createAuthInstance() {
  try {
    return initializeAuth(app, {
      persistence: [
        browserLocalPersistence,
        browserSessionPersistence,
        inMemoryPersistence,
      ],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    return getAuth(app);
  }
}

export const auth = createAuthInstance();
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connectivity check
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}

export function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function sanitizeCategoryList(list: string[]): string[] {
  const unique = Array.from(
    new Set(
      list
        .map((c) => clampString(c, SCHEMA_LIMITS.MAX_CATEGORY_LEN))
        .filter((c) => c.length > 0)
    )
  );
  return unique.slice(0, SCHEMA_LIMITS.MAX_CATEGORIES);
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      return data;
    }

    const defaultProfile = {
      ownerId: user.uid,
      displayName: clampString(user.displayName || 'Mahasiswa', SCHEMA_LIMITS.MAX_DISPLAY_NAME_LEN),
      currency: 'IDR' as const,
      allowanceAmount: 300000,
      allowancePeriod: 'biweekly' as const,
      lastAllowanceDate: '',
      kknTarget: 0,
      incomeCategories: [...DEFAULT_INCOME_CATEGORIES],
      expenseCategories: [...DEFAULT_EXPENSE_CATEGORIES],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, defaultProfile);
    return {
      ...defaultProfile,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileFields(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      | 'displayName'
      | 'currency'
      | 'allowanceAmount'
      | 'allowancePeriod'
      | 'lastAllowanceDate'
      | 'kknTarget'
      | 'incomeCategories'
      | 'expenseCategories'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.displayName !== undefined) {
    payload.displayName = clampString(updates.displayName, SCHEMA_LIMITS.MAX_DISPLAY_NAME_LEN);
  }
  if (updates.currency !== undefined) {
    payload.currency = 'IDR';
  }
  if (updates.allowanceAmount !== undefined) {
    const amt = Math.max(0, Math.min(SCHEMA_LIMITS.MAX_AMOUNT, Math.round(updates.allowanceAmount)));
    payload.allowanceAmount = amt;
  }
  if (updates.allowancePeriod !== undefined) {
    payload.allowancePeriod = updates.allowancePeriod;
  }
  if (updates.lastAllowanceDate !== undefined) {
    const dateVal = updates.lastAllowanceDate.trim();
    payload.lastAllowanceDate =
      dateVal === '' || SCHEMA_LIMITS.DATE_PATTERN.test(dateVal) ? dateVal : '';
  }
  if (updates.kknTarget !== undefined) {
    const target = Math.max(0, Math.min(SCHEMA_LIMITS.MAX_AMOUNT, Math.round(updates.kknTarget)));
    payload.kknTarget = target;
  }
  if (updates.incomeCategories !== undefined) {
    payload.incomeCategories = sanitizeCategoryList(updates.incomeCategories);
  }
  if (updates.expenseCategories !== undefined) {
    payload.expenseCategories = sanitizeCategoryList(updates.expenseCategories);
  }

  try {
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createTransaction(uid: string, input: TransactionFormInput): Promise<string> {
  const path = `users/${uid}/transactions`;
  const title = clampString(input.title, SCHEMA_LIMITS.MAX_TITLE_LEN);
  const category = clampString(input.category, SCHEMA_LIMITS.MAX_CATEGORY_LEN);
  const paymentMethod = clampString(input.paymentMethod, SCHEMA_LIMITS.MAX_PAYMENT_METHOD_LEN);
  const note = clampString(input.note, SCHEMA_LIMITS.MAX_NOTE_LEN);
  const amount = Math.round(input.amount);

  if (!title) throw new Error('Nama atau keterangan transaksi wajib diisi.');
  if (!category) throw new Error('Kategori wajib dipilih.');
  if (!SCHEMA_LIMITS.DATE_PATTERN.test(input.date)) throw new Error('Format tanggal tidak valid.');
  if (!Number.isFinite(amount) || amount <= 0 || amount > SCHEMA_LIMITS.MAX_AMOUNT) {
    throw new Error('Jumlah uang harus lebih besar dari Rp0.');
  }

  try {
    const colRef = collection(db, 'users', uid, 'transactions');
    const docRef = await addDoc(colRef, {
      ownerId: uid,
      type: input.type,
      date: input.date,
      title,
      category,
      amount,
      paymentMethod,
      note,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function editTransaction(
  uid: string,
  txId: string,
  input: TransactionFormInput
): Promise<void> {
  const path = `users/${uid}/transactions/${txId}`;
  const title = clampString(input.title, SCHEMA_LIMITS.MAX_TITLE_LEN);
  const category = clampString(input.category, SCHEMA_LIMITS.MAX_CATEGORY_LEN);
  const paymentMethod = clampString(input.paymentMethod, SCHEMA_LIMITS.MAX_PAYMENT_METHOD_LEN);
  const note = clampString(input.note, SCHEMA_LIMITS.MAX_NOTE_LEN);
  const amount = Math.round(input.amount);

  if (!title) throw new Error('Nama atau keterangan transaksi wajib diisi.');
  if (!category) throw new Error('Kategori wajib dipilih.');
  if (!SCHEMA_LIMITS.DATE_PATTERN.test(input.date)) throw new Error('Format tanggal tidak valid.');
  if (!Number.isFinite(amount) || amount <= 0 || amount > SCHEMA_LIMITS.MAX_AMOUNT) {
    throw new Error('Jumlah uang harus lebih besar dari Rp0.');
  }

  try {
    const docRef = doc(db, 'users', uid, 'transactions', txId);
    await updateDoc(docRef, {
      type: input.type,
      date: input.date,
      title,
      category,
      amount,
      paymentMethod,
      note,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeTransaction(uid: string, txId: string): Promise<void> {
  const path = `users/${uid}/transactions/${txId}`;
  try {
    const docRef = doc(db, 'users', uid, 'transactions', txId);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveBudgetLimit(
  uid: string,
  category: string,
  limitAmount: number
): Promise<void> {
  const cleanCategory = clampString(category, SCHEMA_LIMITS.MAX_CATEGORY_LEN);
  const cleanLimit = Math.max(0, Math.min(SCHEMA_LIMITS.MAX_AMOUNT, Math.round(limitAmount)));
  const budgetId = makeCategoryDocId(cleanCategory);
  const path = `users/${uid}/budgets/${budgetId}`;
  const docRef = doc(db, 'users', uid, 'budgets', budgetId);

  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      await updateDoc(docRef, {
        category: cleanCategory,
        limit: cleanLimit,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ownerId: uid,
        category: cleanCategory,
        limit: cleanLimit,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeBudget(uid: string, budgetId: string): Promise<void> {
  const path = `users/${uid}/budgets/${budgetId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'budgets', budgetId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function computeDebtStatus(amount: number, paidAmount: number): DebtStatus {
  if (paidAmount >= amount) return DebtStatus.PAID;
  if (paidAmount > 0) return DebtStatus.PARTIAL;
  return DebtStatus.UNPAID;
}

export async function createDebt(uid: string, input: DebtFormInput): Promise<string> {
  const path = `users/${uid}/debts`;
  const personName = clampString(input.personName, SCHEMA_LIMITS.MAX_PERSON_NAME_LEN);
  const title = clampString(input.title, SCHEMA_LIMITS.MAX_TITLE_LEN);
  const note = clampString(input.note, SCHEMA_LIMITS.MAX_NOTE_LEN);
  const dueDate = input.dueDate.trim();
  const amount = Math.round(input.amount);
  const paidAmount = Math.max(0, Math.min(amount, Math.round(input.paidAmount || 0)));

  if (!personName) throw new Error('Nama orang / pihak wajib diisi.');
  if (!title) throw new Error('Keperluan atau keterangan singkat wajib diisi.');
  if (!SCHEMA_LIMITS.DATE_PATTERN.test(input.date)) throw new Error('Format tanggal tidak valid.');
  if (dueDate && !SCHEMA_LIMITS.DATE_PATTERN.test(dueDate)) {
    throw new Error('Format tanggal jatuh tempo tidak valid.');
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > SCHEMA_LIMITS.MAX_AMOUNT) {
    throw new Error('Nominal harus lebih besar dari Rp0.');
  }

  try {
    const colRef = collection(db, 'users', uid, 'debts');
    const docRef = await addDoc(colRef, {
      ownerId: uid,
      type: input.type,
      personName,
      title,
      amount,
      paidAmount,
      date: input.date,
      dueDate,
      status: computeDebtStatus(amount, paidAmount),
      note,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function editDebt(
  uid: string,
  debtId: string,
  input: DebtFormInput
): Promise<void> {
  const path = `users/${uid}/debts/${debtId}`;
  const personName = clampString(input.personName, SCHEMA_LIMITS.MAX_PERSON_NAME_LEN);
  const title = clampString(input.title, SCHEMA_LIMITS.MAX_TITLE_LEN);
  const note = clampString(input.note, SCHEMA_LIMITS.MAX_NOTE_LEN);
  const dueDate = input.dueDate.trim();
  const amount = Math.round(input.amount);
  const paidAmount = Math.max(0, Math.min(amount, Math.round(input.paidAmount || 0)));

  if (!personName) throw new Error('Nama orang / pihak wajib diisi.');
  if (!title) throw new Error('Keperluan atau keterangan singkat wajib diisi.');
  if (!SCHEMA_LIMITS.DATE_PATTERN.test(input.date)) throw new Error('Format tanggal tidak valid.');
  if (dueDate && !SCHEMA_LIMITS.DATE_PATTERN.test(dueDate)) {
    throw new Error('Format tanggal jatuh tempo tidak valid.');
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > SCHEMA_LIMITS.MAX_AMOUNT) {
    throw new Error('Nominal harus lebih besar dari Rp0.');
  }

  try {
    const docRef = doc(db, 'users', uid, 'debts', debtId);
    await updateDoc(docRef, {
      type: input.type,
      personName,
      title,
      amount,
      paidAmount,
      date: input.date,
      dueDate,
      status: computeDebtStatus(amount, paidAmount),
      note,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordDebtPayment(
  uid: string,
  debtId: string,
  totalAmount: number,
  newPaidAmount: number
): Promise<void> {
  const path = `users/${uid}/debts/${debtId}`;
  const clampedPaid = Math.max(0, Math.min(totalAmount, Math.round(newPaidAmount)));
  try {
    const docRef = doc(db, 'users', uid, 'debts', debtId);
    await updateDoc(docRef, {
      paidAmount: clampedPaid,
      status: computeDebtStatus(totalAmount, clampedPaid),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeDebt(uid: string, debtId: string): Promise<void> {
  const path = `users/${uid}/debts/${debtId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'debts', debtId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createSavingsGoal(
  uid: string,
  input: SavingsGoalFormInput
): Promise<string> {
  const path = `users/${uid}/savingsGoals`;
  const name = clampString(input.name, SCHEMA_LIMITS.MAX_CATEGORY_LEN);
  const note = clampString(input.note, SCHEMA_LIMITS.MAX_GOAL_NOTE_LEN);
  const target = Math.max(0, Math.min(SCHEMA_LIMITS.MAX_AMOUNT, Math.round(input.target || 0)));

  if (!name) throw new Error('Nama tabungan wajib diisi.');

  try {
    const colRef = collection(db, 'users', uid, 'savingsGoals');
    const docRef = await addDoc(colRef, {
      ownerId: uid,
      name,
      target,
      note,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function editSavingsGoal(
  uid: string,
  goalId: string,
  oldName: string,
  input: SavingsGoalFormInput,
  matchingTransactionIds: string[]
): Promise<void> {
  const path = `users/${uid}/savingsGoals/${goalId}`;
  const name = clampString(input.name, SCHEMA_LIMITS.MAX_CATEGORY_LEN);
  const note = clampString(input.note, SCHEMA_LIMITS.MAX_GOAL_NOTE_LEN);
  const target = Math.max(0, Math.min(SCHEMA_LIMITS.MAX_AMOUNT, Math.round(input.target || 0)));

  if (!name) throw new Error('Nama tabungan wajib diisi.');

  try {
    const batch = writeBatch(db);
    const goalRef = doc(db, 'users', uid, 'savingsGoals', goalId);
    batch.update(goalRef, {
      name,
      target,
      note,
      updatedAt: serverTimestamp(),
    });

    // Keep transaction categories in sync when user renames a savings goal
    if (oldName !== name && matchingTransactionIds.length > 0) {
      for (const txId of matchingTransactionIds.slice(0, 450)) {
        const txRef = doc(db, 'users', uid, 'transactions', txId);
        batch.update(txRef, {
          category: name,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeSavingsGoal(uid: string, goalId: string): Promise<void> {
  const path = `users/${uid}/savingsGoals/${goalId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savingsGoals', goalId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
