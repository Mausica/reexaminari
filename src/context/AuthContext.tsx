import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase.ts';
import {
  classifyGoogleEmailRole,
  ensureUserProfile,
  updateStudentProfileDoc,
} from '../lib/firestoreService.ts';
import type { AuthUser, StudentProfile } from '../shared/types.ts';

interface AuthContextValue {
  user: AuthUser | null;
  authReady: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  updateProfile: (
    profile: Omit<StudentProfile, 'profileCompleted'>
  ) => Promise<AuthUser>;
  logout: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser || !fbUser.email) {
        setUser(null);
        setAuthReady(true);
        return;
      }

      const roleCheck = classifyGoogleEmailRole(fbUser.email);
      if (!roleCheck.allowed) {
        await signOut(auth);
        setUser(null);
        setAuthError(
          roleCheck.error ||
            `Contul ${fbUser.email} nu este autorizat în portalul AFAHC.`
        );
        setAuthReady(true);
        return;
      }

      try {
        const profileUser = await ensureUserProfile({
          uid: fbUser.uid,
          email: fbUser.email,
          displayName: fbUser.displayName,
        });
        setUser(profileUser);
        setAuthError(null);
      } catch (err) {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Nu s-a putut încărca profilul instituțional.'
        );
        setUser(null);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const email = cred.user.email || '';
      const roleCheck = classifyGoogleEmailRole(email);
      if (!roleCheck.allowed) {
        await signOut(auth);
        setUser(null);
        throw new Error(
          roleCheck.error ||
            `Contul ${email} nu este autorizat în portalul AFAHC.`
        );
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Autentificarea cu Google nu a putut fi finalizată.';
      if (!message.includes('popup-closed-by-user')) {
        setAuthError(message);
      }
      throw err;
    }
  }, []);

  const updateProfile = useCallback(
    async (profile: Omit<StudentProfile, 'profileCompleted'>) => {
      if (!user) throw new Error('Autentificare necesară.');
      const updated = await updateStudentProfileDoc(user.id, profile);
      setUser(updated);
      return updated;
    },
    [user]
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    setUser(null);
    setAuthError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        authError,
        signInWithGoogle,
        updateProfile,
        logout,
        clearError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
