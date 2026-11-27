import ClientAgenda from '../../components/ClientAgenda';
import CoachAgenda from '../../components/CoachAgenda';
import { useAuth } from '../../lib/auth';

// Agenda HMT : le coach publie ses créneaux et valide les demandes ; le client réserve sans compte Resadmin.
export default function Reserver() {
  const { profile } = useAuth();
  return profile?.role === 'coach' ? <CoachAgenda /> : <ClientAgenda />;
}
