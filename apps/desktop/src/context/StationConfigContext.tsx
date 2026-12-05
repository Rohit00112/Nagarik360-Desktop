import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getBaseApiUrl, getIpcHeaders } from '../lib/api';
import { useAuth } from './AuthContext';

export interface StationConfig {
  stationName: string;
  deskIdentifier: string;
  inChargeOfficer: string;
  helpline: string;
  defaultStatus: string;
  autoDeparture: boolean;
  tableDensity: 'compact' | 'spacious';
  includeSeal: boolean;
  includeQr: boolean;
  receiptCopies: string;
  receiptFormat: 'thermal_80mm' | 'a5_official';
  receiptFooter: string;
}

export const DEFAULT_STATION_CONFIG: StationConfig = {
  stationName: 'नेपाल प्रहरी जिल्ला परिसर, नागरिक सहायता कक्ष',
  deskIdentifier: 'डेस्क नं. १ (सोधपुछ तथा दर्ता फाँट)',
  inChargeOfficer: 'प्रमुख प्रशासकीय अधिकृत',
  helpline: '१००',
  defaultStatus: 'काम भएको',
  autoDeparture: true,
  tableDensity: 'compact',
  includeSeal: true,
  includeQr: true,
  receiptCopies: '2',
  receiptFormat: 'a5_official',
  receiptFooter: 'सत्य, सेवा, सुरक्षणम् (नेपाल प्रहरी)',
};

interface StationConfigContextType {
  stationConfig: StationConfig;
  saveStationConfig: (next: StationConfig) => Promise<StationConfig>;
  refreshStationConfig: () => Promise<void>;
}

const StationConfigContext = createContext<StationConfigContextType | undefined>(undefined);

const STORAGE_KEY = 'nagarik360_station_config';

export const StationConfigProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, token, user } = useAuth();
  const [stationConfig, setStationConfig] = useState<StationConfig>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return { ...DEFAULT_STATION_CONFIG, ...JSON.parse(raw) };
      }
    } catch {
      // ignore
    }
    return DEFAULT_STATION_CONFIG;
  });

  const refreshStationConfig = useCallback(async () => {
    const activeToken = token || localStorage.getItem('nagarik360_token');
    if (!activeToken || user?.must_change_password) return;
    try {
      const res = await fetch(`${getBaseApiUrl()}/api/v1/station-config/`, {
        headers: {
          ...getIpcHeaders(),
          Authorization: `Bearer ${activeToken}`,
        },
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = await res.json();
        const merged: StationConfig = { ...DEFAULT_STATION_CONFIG, ...data };
        setStationConfig(merged);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      }
    } catch {
      // retain cached local configuration
    }
  }, [token, user?.must_change_password]);

  useEffect(() => {
    if (isAuthenticated && !user?.must_change_password) {
      refreshStationConfig();
    }
  }, [isAuthenticated, user?.must_change_password, refreshStationConfig]);

  const saveStationConfig = useCallback(
    async (next: StationConfig): Promise<StationConfig> => {
      const merged: StationConfig = { ...DEFAULT_STATION_CONFIG, ...next };
      setStationConfig(merged);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));

      const activeToken = token || localStorage.getItem('nagarik360_token');
      if (!activeToken) return merged;

      const res = await fetch(`${getBaseApiUrl()}/api/v1/station-config/`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...getIpcHeaders(),
          Authorization: `Bearer ${activeToken}`,
        },
        body: JSON.stringify({
          station_name: merged.stationName,
          desk_identifier: merged.deskIdentifier,
          in_charge_officer: merged.inChargeOfficer,
          helpline: merged.helpline,
          default_status: merged.defaultStatus,
          auto_departure: merged.autoDeparture,
          table_density: merged.tableDensity,
          include_seal: merged.includeSeal,
          include_qr: merged.includeQr,
          receipt_copies: merged.receiptCopies,
          receipt_format: merged.receiptFormat,
          receipt_footer: merged.receiptFooter,
        }),
      });
      if (res.ok) {
        const saved = await res.json();
        const finalCfg = { ...DEFAULT_STATION_CONFIG, ...saved };
        setStationConfig(finalCfg);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(finalCfg));
        return finalCfg;
      }
      return merged;
    },
    [token]
  );

  return (
    <StationConfigContext.Provider value={{ stationConfig, saveStationConfig, refreshStationConfig }}>
      {children}
    </StationConfigContext.Provider>
  );
};

export const useStationConfig = (): StationConfigContextType => {
  const ctx = useContext(StationConfigContext);
  if (!ctx) {
    throw new Error('useStationConfig must be used within StationConfigProvider');
  }
  return ctx;
};
