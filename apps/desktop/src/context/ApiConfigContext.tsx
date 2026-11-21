import React, { createContext, useContext, useState, useEffect } from 'react';
import { getBaseApiUrl, setBaseApiUrl, checkServerHealth } from '../lib/api';

interface ApiConfigContextType {
  apiUrl: string;
  isOnline: boolean;
  isChecking: boolean;
  updateApiUrl: (newUrl: string) => Promise<boolean>;
  recheckConnection: () => Promise<void>;
}

const ApiConfigContext = createContext<ApiConfigContextType | undefined>(undefined);

export const ApiConfigProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [apiUrl, setApiUrlState] = useState<string>(getBaseApiUrl());
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [isChecking, setIsChecking] = useState<boolean>(false);

  const recheckConnection = async () => {
    setIsChecking(true);
    const online = await checkServerHealth();
    setIsOnline(online);
    setIsChecking(false);
  };

  useEffect(() => {
    recheckConnection();
    const interval = setInterval(recheckConnection, 15000);
    return () => clearInterval(interval);
  }, [apiUrl]);

  const updateApiUrl = async (newUrl: string): Promise<boolean> => {
    setBaseApiUrl(newUrl);
    setApiUrlState(newUrl);
    setIsChecking(true);
    const online = await checkServerHealth();
    setIsOnline(online);
    setIsChecking(false);
    return online;
  };

  return (
    <ApiConfigContext.Provider value={{ apiUrl, isOnline, isChecking, updateApiUrl, recheckConnection }}>
      {children}
    </ApiConfigContext.Provider>
  );
};

export const useApiConfig = () => {
  const context = useContext(ApiConfigContext);
  if (!context) {
    throw new Error('useApiConfig must be used within an ApiConfigProvider');
  }
  return context;
};
