import { useEffect, useRef } from 'react';
import { logger } from '@/lib/logger';

declare global {
  interface Window {
    JitsiMeetExternalAPI: any;
  }
}

interface JitsiMeetingProps {
  roomName: string;
  serverUrl?: string;
  userInfo?: {
    displayName: string;
    email: string;
  };
  configOverwrite?: any;
  interfaceConfigOverwrite?: any;
  onReady?: () => void;
  onParticipantLeft?: () => void;
  onParticipantJoined?: () => void;
  onVideoConferenceJoined?: () => void;
  onVideoConferenceLeft?: () => void;
}

export function JitsiMeeting({
  roomName,
  serverUrl,
  userInfo,
  configOverwrite,
  interfaceConfigOverwrite,
  onReady,
  onParticipantLeft,
  onParticipantJoined,
  onVideoConferenceJoined,
  onVideoConferenceLeft,
}: JitsiMeetingProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<any>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // Load Jitsi Meet external API script
    const script = document.createElement('script');
    script.src = 'https://8x8.vc/external_api.js';
    script.async = true;
    script.defer = true;

    script.onload = () => {
      if (!containerRef.current || !window.JitsiMeetExternalAPI) return;

      const defaultConfig = {
        parentNode: containerRef.current,
        roomName,
        width: '100%',
        height: '100%',
        configOverwrite: {
          startWithAudioMuted: false,
          startWithVideoMuted: false,
          enableWelcomePage: false,
          enableClosePage: false,
          disableDeepLinking: true,
          defaultLanguage: 'en',
          ...configOverwrite,
        },
        interfaceConfigOverwrite: {
          TOOLBAR_BUTTONS: [
            'microphone',
            'camera',
            'closedcaptions',
            'desktop',
            'fullscreen',
            'fodeviceselection',
            'hangup',
            'chat',
            'settings',
            'videoquality',
            'filmstrip',
            'feedback',
            'stats',
            'shortcuts',
            'tileview',
            'download',
            'help',
            'mute-everyone',
            'mute-video-everyone',
            'security',
          ],
          SETTINGS_SECTIONS: ['devices', 'language', 'moderator', 'profile'],
          DEFAULT_BACKGROUND: '#1a1a1a',
          ...interfaceConfigOverwrite,
        },
        userInfo: userInfo || {},
      };

      if (serverUrl) {
        defaultConfig.configOverwrite = {
          ...defaultConfig.configOverwrite,
          serviceUrl: serverUrl,
        };
      }

      apiRef.current = new window.JitsiMeetExternalAPI(
        serverUrl || 'meet.jit.si',
        defaultConfig
      );

      // Event handlers
      apiRef.current.addEventListeners({
        readyToClose: () => {
          if (onReady) onReady();
        },
        participantLeft: () => {
          if (onParticipantLeft) onParticipantLeft();
        },
        participantJoined: () => {
          if (onParticipantJoined) onParticipantJoined();
        },
        videoConferenceJoined: () => {
          if (onVideoConferenceJoined) onVideoConferenceJoined();
        },
        videoConferenceLeft: () => {
          if (onVideoConferenceLeft) onVideoConferenceLeft();
        },
      });
    };

    script.onerror = () => {
      logger.error('Failed to load Jitsi Meet external API');
    };

    document.body.appendChild(script);

    return () => {
      if (apiRef.current) {
        try {
          apiRef.current.dispose();
        } catch (error) {
          logger.error('Error disposing Jitsi API', error);
        }
      }
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, [roomName, serverUrl]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full min-h-[500px] bg-black rounded-lg overflow-hidden"
      style={{ aspectRatio: '16/9' }}
    />
  );
}

