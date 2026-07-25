import React, { useState } from 'react';
import AuthScreen from './components/AuthScreen';
import UserPortal from './components/UserPortal';
import CaregiverPortal from './components/CaregiverPortal';

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);

  const handleLoginSuccess = (userData) => {
    setCurrentUser(userData);
  };

  const handleLogout = () => {
    setCurrentUser(null);
  };

  const handleUpdateUser = (updatedData) => {
    setCurrentUser((prev) => ({ ...prev, ...updatedData }));
  };

  const handleSwitchRole = () => {
    if (!currentUser) return;
    const newRole = currentUser.role === 'USER' ? 'CAREGIVER' : 'USER';
    setCurrentUser({
      ...currentUser,
      role: newRole
    });
  };

  if (!currentUser) {
    return <AuthScreen onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div>
      {currentUser.role === 'USER' ? (
        <UserPortal
          user={currentUser}
          onUpdateUser={handleUpdateUser}
          onLogout={handleLogout}
          onSwitchRole={handleSwitchRole}
        />
      ) : (
        <CaregiverPortal
          user={currentUser}
          onLogout={handleLogout}
          onSwitchRole={handleSwitchRole}
        />
      )}
    </div>
  );
}
