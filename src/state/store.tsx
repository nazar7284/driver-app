import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { AppState as RNAppState } from 'react-native';
import * as api from '../api/mockServer';
import { parseSchedule } from '../domain/schedule';
import type { AssignmentRecord } from '../domain/types';
import { initialState, pickPersisted, reducer, type AppState, type PersistedState } from './reducer';

const STORAGE_KEY = 'waybill/state/v1';
const POLL_MS = 6000;

export type SyncState = 'idle' | 'syncing' | 'offline';

interface Store {
  state: AppState;
  syncState: SyncState;
  /** Records as a list, in no particular order. Grouping is the screen's job. */
  records: AssignmentRecord[];
  login(identifier: string, password: string): Promise<void>;
  logout(): void;
  advance(id: string): void;
  undo(id: string): void;
  acknowledge(id: string): void;
  refresh(): Promise<void>;
  debug: {
    simulateDispatcherChange(): void;
    offline: boolean;
    setOffline(v: boolean): void;
  };
}

const StoreContext = createContext<Store | null>(null);

export const useStore = (): Store => {
  const s = useContext(StoreContext);
  if (!s) throw new Error('useStore must be used inside <StoreProvider>');
  return s;
};

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const nowIso = () => new Date().toISOString();

async function load(): Promise<PersistedState | null> {
  try {
    const text = await AsyncStorage.getItem(STORAGE_KEY);
    if (!text) return null;
    const v = JSON.parse(text);
    const ok = v && typeof v === 'object' && v.records && typeof v.records === 'object' && Array.isArray(v.outbox);
    return ok ? (v as PersistedState) : null; // corrupt data: start clean instead of crashing
  } catch {
    return null;
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [offline, setOfflineFlag] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const syncing = useRef(false);

  // Restore what the driver had before the app was closed.
  useEffect(() => {
    load().then((saved) => dispatch({ type: 'HYDRATE', saved }));
  }, []);

  // Save on every change to the persisted part. The data is small, so no debounce.
  useEffect(() => {
    if (!state.hydrated) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(pickPersisted(state))).catch(() => {});
  }, [state.hydrated, state.session, state.records, state.outbox, state.lastSyncAt]);

  const sync = useCallback(async () => {
    if (syncing.current || !stateRef.current.session) return;
    syncing.current = true;
    setSyncState('syncing');
    try {
      const pending = stateRef.current.outbox;
      if (pending.length) {
        const delivered = await api.pushEvents(pending);
        dispatch({ type: 'EVENTS_DELIVERED', ids: delivered });
      }
      const data = parseSchedule(await api.fetchSchedule());
      dispatch({ type: 'SERVER_SCHEDULE', data, at: nowIso() });
      setSyncState('idle');
    } catch {
      setSyncState('offline');
    } finally {
      syncing.current = false;
    }
  }, []);

  // Keep in sync while signed in: on sign-in, on a timer, and when the app returns to the foreground.
  const signedIn = !!state.session;
  useEffect(() => {
    if (!signedIn) return;
    sync();
    const timer = setInterval(sync, POLL_MS);
    const sub = RNAppState.addEventListener('change', (s) => s === 'active' && sync());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [signedIn, sync]);

  const buzz = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  };

  const value = useMemo<Store>(
    () => ({
      state,
      syncState,
      records: Object.values(state.records),
      async login(identifier, password) {
        const session = await api.login(identifier, password);
        dispatch({ type: 'LOGIN', session });
      },
      logout() {
        AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
        dispatch({ type: 'LOGOUT' });
      },
      advance(id) {
        const rec = stateRef.current.records[id];
        if (!rec) return;
        buzz();
        dispatch({ type: 'ADVANCE', id, from: rec.status, at: nowIso(), eventId: newId() });
        setTimeout(sync, 0);
      },
      undo(id) {
        const rec = stateRef.current.records[id];
        if (!rec) return;
        dispatch({ type: 'UNDO', id, from: rec.status, at: nowIso(), eventId: newId() });
        setTimeout(sync, 0);
      },
      acknowledge(id) {
        buzz();
        dispatch({ type: 'ACK_CHANGE', id, at: nowIso(), eventId: newId() });
        setTimeout(sync, 0);
      },
      refresh: sync,
      debug: {
        simulateDispatcherChange() {
          api.simulateDispatcherChange();
          sync();
        },
        offline,
        setOffline(v) {
          api.setServerReachable(!v);
          setOfflineFlag(v);
          if (!v) sync();
        },
      },
    }),
    [state, syncState, offline, sync],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
