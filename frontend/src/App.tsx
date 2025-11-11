import { Routes, Route } from 'react-router-dom';
import { Authenticator } from '@aws-amplify/ui-react';
import '@aws-amplify/ui-react/styles.css';
import Dashboard from './pages/Dashboard';
import Students from './pages/Students';
import Bookings from './pages/Bookings';
import Conflicts from './pages/Conflicts';
import TFRs from './pages/TFRs';
import Layout from './components/Layout';

function App() {
  return (
    <Authenticator>
      {({ signOut, user }) => (
        <Layout user={user} signOut={signOut}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/students" element={<Students />} />
            <Route path="/bookings" element={<Bookings />} />
            <Route path="/conflicts" element={<Conflicts />} />
            <Route path="/tfrs" element={<TFRs />} />
          </Routes>
        </Layout>
      )}
    </Authenticator>
  );
}

export default App;

