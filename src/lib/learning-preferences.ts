export type Preferences = { scheduleReminder: boolean; progressReminder: boolean; autoplay: boolean };

const defaults: Preferences = { scheduleReminder: true, progressReminder: false, autoplay: false };
const preferenceKey = (userId: string) => 'uah_participant_preferences_' + userId;

export function readPreferences(userId: string): Preferences {
  if (!userId) return defaults;
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey(userId)) || '{}');
    return {
      scheduleReminder: typeof saved?.scheduleReminder === 'boolean' ? saved.scheduleReminder : defaults.scheduleReminder,
      progressReminder: saved?.progressReminder === true,
      autoplay: saved?.autoplay === true,
    };
  } catch {
    return defaults;
  }
}

export function savePreferences(userId: string, preferences: Preferences) {
  if (!userId) return false;
  try {
    localStorage.setItem(preferenceKey(userId), JSON.stringify(preferences));
    return true;
  } catch {
    return false;
  }
}
