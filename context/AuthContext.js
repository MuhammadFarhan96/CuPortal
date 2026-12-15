import React, { createContext, useContext, useEffect, useState } from 'react';
import { onIdTokenChanged } from 'firebase/auth';
import { onSnapshot } from 'firebase/firestore';
import * as SecureStore from 'expo-secure-store';
import { authorize } from '../models/portal.mjs';
import { auth, setDemoAccess } from '../services/firebase';
import { ref } from '../services/records';
import { demoRole, demoUid } from '../models/demoAccess.mjs';
import { logOut, refreshIdentity, signIn } from '../services/authentication';

const AuthContext = createContext(null);
const selectedKey = 'cuportal.selectedPortal';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [version, setVersion] = useState(0);
  const [demoAccessRole, setDemoAccessRole] = useState(null);
  const [profile, setProfile] = useState(null);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(Boolean(auth));
  const [profileLoading, setProfileLoading] = useState(false);
  const [problem, setProblem] = useState(null);
  useEffect(() => {
    if (!auth) return undefined;
    let active = true;
    let revision = 0;
    const unsubscribe = onIdTokenChanged(auth, async (identity) => {
      const current = ++revision;
      const [saved, token] = identity ? await Promise.all([
        SecureStore.getItemAsync(selectedKey).catch(() => null),
        identity.getIdTokenResult().catch(() => null),
      ]) : [null, null];
      if (!active || revision !== current) return;
      const role = demoRole(identity, token?.claims);
      setDemoAccess(role);
      setDemoAccessRole(role);
      setSelected(saved);
      setUser(identity);
      setVersion((value) => value + 1);
      if (!identity) { setProfile(null); setProblem(null); setProfileLoading(false); }
      setLoading(false);
    });
    return () => { active = false; unsubscribe(); };
  }, []);
  const uid = demoAccessRole ? demoUid(demoAccessRole) : user?.uid;
  const verified = user?.emailVerified === true;
  useEffect(() => {
    if (!uid || (!verified && !demoAccessRole)) {
      setProfile(null);
      setProfileLoading(false);
      return undefined;
    }
    setProfileLoading(true);
    setProblem(null);
    return onSnapshot(ref('users/' + uid), (snapshot) => {
      setProfile(snapshot.exists() ? { ...snapshot.data(), id: snapshot.id } : null);
      setProfileLoading(false);
    }, (failure) => {
      setProblem(failure);
      setProfile(null);
      setProfileLoading(false);
    });
  }, [uid, verified, demoAccessRole, version]);

  async function login(portal, email, password) {
    await SecureStore.setItemAsync(selectedKey, portal);
    setSelected(portal);
    await signIn(email, password);
  }
  async function logout() {
    await logOut();
    await SecureStore.deleteItemAsync(selectedKey).catch(() => {});
  }
  const approved = profile?.id === uid && authorize(user, profile, demoAccessRole) && (!selected || selected === profile.role);
  return <AuthContext.Provider value={{
    user, profile, selected, approved, demoAccessRole, loading: loading || profileLoading, problem, login, logout,
    refresh: async () => { await refreshIdentity(); setVersion((value) => value + 1); },
  }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
