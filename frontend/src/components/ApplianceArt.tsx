import React from 'react';

export interface ApplianceMeta {
  displayName: string;
  subtitle: string;
  risk: string;
  color: string;
  rgb: string;
}

export const APPLIANCE_META: Record<string, ApplianceMeta> = {
  AirConditioner: {
    displayName: 'Air Conditioner',
    subtitle: 'Climate & Temp',
    risk: 'MEDIUM RISK',
    color: '#38bdf8',
    rgb: '6, 182, 212',
  },
  BluetoothSpeaker: {
    displayName: 'Bluetooth Speaker',
    subtitle: 'Audio Playback',
    risk: 'LOW RISK',
    color: '#a855f7',
    rgb: '168, 85, 247',
  },
  Doorlock: {
    displayName: 'Door Lock',
    subtitle: 'Smart Security',
    risk: 'HIGH RISK',
    color: '#fb923c',
    rgb: '245, 158, 11',
  },
  ElectricLight: {
    displayName: 'Electric Light',
    subtitle: 'Room Lighting',
    risk: 'LOW RISK',
    color: '#facc15',
    rgb: '250, 204, 21',
  },
  TV: {
    displayName: 'TV',
    subtitle: 'Multiview Channels',
    risk: 'LOW RISK',
    color: '#60a5fa',
    rgb: '59, 130, 246',
  },
};

export const APPLIANCE_ORDER = ['AirConditioner', 'BluetoothSpeaker', 'Doorlock', 'ElectricLight', 'TV'];

interface ApplianceArtProps {
  appliance: string;
  active?: boolean;
  state?: string;
  size?: number;
  alwaysColored?: boolean;
}

export const ApplianceArt: React.FC<ApplianceArtProps> = ({
  appliance,
  active = false,
  state,
  size = 44,
  alwaysColored = true,
}) => {
  const colored = active || alwaysColored;

  switch (appliance) {
    case 'AirConditioner': {
      const primary = colored ? '#38bdf8' : '#64748b';
      const secondary = colored ? '#0284c7' : '#475569';
      const accent = colored ? '#bae6fd' : '#94a3b8';
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <rect x="5" y="10" width="38" height="20" rx="5" fill={primary} />
          <rect x="8" y="13" width="32" height="5" rx="2" fill={secondary} opacity="0.45" />
          <circle cx="37" cy="15.5" r="1.5" fill={accent} />
          <rect x="9" y="23" width="30" height="3.5" rx="1.75" fill={secondary} />
          <path d="M14 33C13 36 15 38 14 41" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M24 33C23 36 25 38 24 41" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M34 33C33 36 35 38 34 41" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    }

    case 'BluetoothSpeaker': {
      const body = colored ? '#9333ea' : '#64748b';
      const inner = colored ? '#3b0764' : '#334155';
      const ring = colored ? '#d8b4fe' : '#94a3b8';
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <rect x="12" y="5" width="24" height="38" rx="6" fill={body} />
          <rect x="14.5" y="7.5" width="19" height="33" rx="4" stroke={ring} strokeOpacity="0.35" strokeWidth="1.2" />
          <circle cx="24" cy="15" r="4" fill={inner} stroke={ring} strokeWidth="1.5" />
          <circle cx="24" cy="15" r="1.4" fill={ring} />
          <circle cx="24" cy="30" r="7.5" fill={inner} stroke={ring} strokeWidth="1.8" />
          <circle cx="24" cy="30" r="3" fill={body} />
        </svg>
      );
    }

    case 'Doorlock': {
      const body = colored ? '#f59e0b' : '#64748b';
      const shackle = colored ? '#fdba74' : '#94a3b8';
      const keyhole = colored ? '#451a03' : '#1e293b';
      const isUnlocked = state === 'UNLOCKED';
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          {isUnlocked ? (
            <path
              d="M17 21V15C17 11.134 20.134 8 24 8C27.5 8 30.3 10.55 30.9 13.9"
              stroke={shackle}
              strokeWidth="4"
              strokeLinecap="round"
            />
          ) : (
            <path
              d="M17 21V15C17 11.134 20.134 8 24 8C27.866 8 31 11.134 31 15V21"
              stroke={shackle}
              strokeWidth="4"
              strokeLinecap="round"
            />
          )}
          <rect x="10" y="20" width="28" height="22" rx="6" fill={body} />
          <circle cx="24" cy="29.5" r="3.2" fill={keyhole} />
          <rect x="22.5" y="31" width="3" height="5.5" rx="1.5" fill={keyhole} />
        </svg>
      );
    }

    case 'ElectricLight': {
      const glass = colored ? '#fde047' : '#64748b';
      const core = colored ? '#fef9c3' : '#94a3b8';
      const base = colored ? '#94a3b8' : '#475569';
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          {active && (
            <circle cx="24" cy="20" r="17" fill="rgba(250, 204, 21, 0.24)" />
          )}
          <path
            d="M24 6C16.82 6 11 11.82 11 19C11 23.62 13.42 27.67 17.07 29.97C18.2 30.69 19 31.86 19 33.2V34.5C19 35.6 19.9 36.5 21 36.5H27C28.1 36.5 29 35.6 29 34.5V33.2C29 31.86 29.8 30.69 30.93 29.97C34.58 27.67 37 23.62 37 19C37 11.82 31.18 6 24 6Z"
            fill={glass}
          />
          <ellipse cx="21" cy="14" rx="4.5" ry="6" fill={core} opacity="0.55" />
          <rect x="19" y="37.5" width="10" height="2.6" rx="1.3" fill={base} />
          <rect x="20.5" y="41" width="7" height="2.4" rx="1.2" fill={base} />
        </svg>
      );
    }

    case 'TV':
    default: {
      const frame = colored ? '#3b82f6' : '#64748b';
      const screen = colored ? '#1e3a8a' : '#334155';
      const glow = colored ? '#93c5fd' : '#94a3b8';
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <rect x="6" y="9" width="36" height="24" rx="4.5" fill={frame} />
          <rect x="9" y="12" width="30" height="18" rx="2.5" fill={screen} />
          {active && (
            <path d="M12 27L22 15H35L25 27H12Z" fill={glow} opacity="0.22" />
          )}
          <rect x="21" y="33" width="6" height="4" fill={frame} />
          <rect x="15" y="37" width="18" height="3" rx="1.5" fill={glow} opacity="0.85" />
        </svg>
      );
    }
  }
};
