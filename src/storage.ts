// Saving on the device. Storage can be turned off or full, and then the game
// still plays: it just isn't remembered.

export interface Store {
  read(key: string): string | null;
  write(key: string, value: string): void;
}

export const deviceStore: Store = {
  read(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  write(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Nothing useful to do: keep playing.
    }
  },
};
