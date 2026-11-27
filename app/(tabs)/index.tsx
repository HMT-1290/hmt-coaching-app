import { useAuth } from '../../lib/auth';
import ClientHome from '../../components/ClientHome';
import CoachHome from '../../components/CoachHome';

export default function Home() {
  const { profile } = useAuth();
  return profile?.role === 'coach' ? <CoachHome /> : <ClientHome />;
}
