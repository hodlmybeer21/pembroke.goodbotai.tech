const key = 'pembroke.resident.parcel.v1';

export function parcelPreference(homes: { id?: string }[], storage = () => window.localStorage) {
  const valid = (id: string | null) => id && homes.some(home => home.id === id);
  return {
    read() {
      try {
        const id = storage().getItem(key);
        return valid(id) ? id : null;
      } catch { return null; }
    },
    save(id: string) {
      if (!valid(id)) return false;
      try { storage().setItem(key, id); return true; } catch { return false; }
    },
    forget() {
      try { storage().removeItem(key); return true; } catch { return false; }
    },
  };
}
