
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { supabase, supabaseConfigError, ADMIN_ROLES } from "../../lib/supabaseClient";

const AuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [state, setState] = useState({
    loading: Boolean(supabase),
    session: null,
    profile: null,
    error: supabaseConfigError,
  });

  const loadProfile = useCallback(async (session) => {
    if (!session) {
      return setState((s) => ({
        ...s,
        loading: false,
        session: null,
        profile: null,
      }));
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, role, status, created_at, updated_at")
      .eq("id", session.user.id)
      .maybeSingle();

    setState({
      loading: false,
      session,
      profile: data || null,
      error: error ? `Could not load your profile: ${error.message}` : null,
    });
  }, []);

  useEffect(() => {
    if (!supabase) return undefined;

    supabase.auth.getSession().then(({ data }) => {
      loadProfile(data.session);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => loadProfile(session), 0);
    });

    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  const signIn = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (!error) return null;

    if (/invalid api key/i.test(error.message)) {
      return "Supabase rejected the API key. Check VITE_SUPABASE_ANON_KEY matches VITE_SUPABASE_URL's project and redeploy.";
    }

    if (/invalid login credentials/i.test(error.message)) {
      return "Incorrect email or password.";
    }

    if (/email not confirmed/i.test(error.message)) {
      return "This email address has not been confirmed in Supabase Auth.";
    }

    return error.message;
  };

  const sendPasswordReset = async (email) => {
    if (!supabase) return supabaseConfigError || "Supabase is not configured.";

    const redirectTo = `${window.location.origin}/admin/reset-password`;

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });

    return error ? error.message : null;
  };

  const updatePassword = async (password) => {
    if (!supabase) return supabaseConfigError || "Supabase is not configured.";

    const { error } = await supabase.auth.updateUser({ password });

    return error ? error.message : null;
  };

  const signOut = async () => {
    await supabase?.auth.signOut();

    setState((s) => ({
      ...s,
      session: null,
      profile: null,
    }));
  };

  const role = state.profile?.role;
  const active = String(state.profile?.status || "").toLowerCase() === "active";
  const isAdmin = Boolean(
    state.session && ADMIN_ROLES.includes(role) && active
  );

  return (
    <AuthContext.Provider
      value={{
        ...state,
        isAdmin,
        active,
        role,
        signIn,
        signOut,
        sendPasswordReset,
        updatePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAdminAuth = () => useContext(AuthContext);
