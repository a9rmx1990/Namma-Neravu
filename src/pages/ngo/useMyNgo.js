import { useAuth } from '../../hooks/useAuth.jsx';
import { useNgo } from '../../hooks/useFirestore.js';

/** The signed-in staff member's NGO (live). */
export function useMyNgo() {
  const { profile } = useAuth();
  return useNgo(profile?.ngoId);
}
