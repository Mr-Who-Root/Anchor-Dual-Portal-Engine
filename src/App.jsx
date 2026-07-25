import React, { useState } from 'react';
import AuthScreen from './components/AuthScreen';
import UserPortal from './components/UserPortal';
import CaregiverPortal from './components/CaregiverPortal';
import { apiFetch } from './api';

const USER_STORAGE_KEY = 'bridgeway-user';

function loadStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    const user = raw ? JSON.parse(raw) : null;
    return user?.token ? user : null;
  } catch {
    return null;
  }
}

function saveStoredUser(user) {
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

function clearStoredUser() {
  localStorage.removeItem(USER_STORAGE_KEY);
}

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => loadStoredUser());

  const handleLoginSuccess = (userData) => {
    saveStoredUser(userData);
    setCurrentUser(userData);
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/v1/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session even if the network call fails.
    }
    clearStoredUser();
    setCurrentUser(null);
  };

  const handleUpdateUser = (updatedData) => {
    setCurrentUser((prev) => {
      const next = { ...prev, ...updatedData };
      saveStoredUser(next);
      return next;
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
        />
      ) : (
        <CaregiverPortal
          user={currentUser}
          onUpdateUser={handleUpdateUser}
          onLogout={handleLogout}
        />
      )}
    </div>
  );
}
