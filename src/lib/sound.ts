/**
 * Sound utility for playing notification and message sounds
 */

let audioContext: AudioContext | null = null;

/**
 * Initialize audio context (required for some browsers)
 */
function getAudioContext(): AudioContext {
  if (!audioContext) {
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  return audioContext;
}

/**
 * Play a simple notification sound using Web Audio API
 * This generates a pleasant "ding" sound
 */
export function playNotificationSound(): void {
  try {
    const ctx = getAudioContext();
    
    // Create oscillator for the main tone
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();
    
    // Connect nodes
    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);
    
    // Configure the sound: A pleasant two-tone chime
    oscillator.frequency.setValueAtTime(800, ctx.currentTime);
    oscillator.frequency.setValueAtTime(1000, ctx.currentTime + 0.1);
    oscillator.type = 'sine';
    
    // Create envelope for smooth fade in/out
    gainNode.gain.setValueAtTime(0, ctx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
    
    // Play and stop
    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + 0.3);
  } catch (error) {
    console.warn('Failed to play notification sound:', error);
  }
}

/**
 * Play a message sound (slightly different tone)
 */
export function playMessageSound(): void {
  try {
    const ctx = getAudioContext();
    
    // Create oscillator for the main tone
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();
    
    // Connect nodes
    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);
    
    // Configure the sound: A shorter, softer tone for messages
    oscillator.frequency.value = 600;
    oscillator.type = 'sine';
    
    // Create envelope for smooth fade in/out
    gainNode.gain.setValueAtTime(0, ctx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.25, ctx.currentTime + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
    
    // Play and stop
    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + 0.2);
  } catch (error) {
    console.warn('Failed to play message sound:', error);
  }
}

/**
 * Check if sound should be played based on preferences
 */
export function shouldPlaySound(soundEnabled: boolean = true): boolean {
  // Check browser permissions and user preference
  if (!soundEnabled) return false;
  
  // Check if audio context is allowed (some browsers require user interaction first)
  try {
    const ctx = getAudioContext();
    return ctx.state !== 'suspended';
  } catch {
    return false;
  }
}

/**
 * Resume audio context if suspended (required after user interaction)
 */
export function resumeAudioContext(): void {
  try {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
  } catch (error) {
    console.warn('Failed to resume audio context:', error);
  }
}

