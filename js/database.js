// init db storage

const storeId = "s";
const draftId = "wip";
let db;
let imageId;
let imageIdError;

// keep id in storage so duplicates are avoided in next sessions
try {
  imageId = localStorage.getItem("idb-last-image");
  if (!imageId) {
    imageId = 0;
    localStorage.setItem("idb-last-image", imageId);
  } else imageId++;
} catch (error) {
  imageIdError = error;
}

const dbReady = new Promise((resolve, reject) => {
  const req = window.indexedDB.open("db", 1);
  req.onupgradeneeded = () => {
    if (!req.result.objectStoreNames.contains(storeId)) {
      req.result.createObjectStore(storeId);
    }
  };
  req.onsuccess = () => {
    db = req.result;
    resolve(db);
  };
  req.onerror = () => reject(req.error);
});

dbReady.catch(console.error);

export const loadDraft = async () => {
  const database = await dbReady;
  return new Promise((resolve, reject) => {
    const tx = database.transaction(storeId, "readonly");
    const req = tx.objectStore(storeId).get(draftId);
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error || new Error("Loading draft aborted"));
  });
};

export const saveDraft = async (blob) => {
  const database = await dbReady;
  return new Promise((resolve, reject) => {
    const tx = database.transaction(storeId, "readwrite");
    tx.objectStore(storeId).put(blob, draftId);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error("Saving draft aborted"));
  });
};

// fn that gets all images from db and calls callback on them
export const loadImages = (onload, onerror = console.error) => {
  let req;
  try {
    req = window.indexedDB.open("db", 1);
  } catch (error) {
    return onerror(error);
  }
  req.onerror = () => onerror(req.error);

  req.onupgradeneeded = () => {
    if (!req.result.objectStoreNames.contains(storeId)) {
      req.result.createObjectStore(storeId);
    }
  };

  req.onsuccess = () => {
    let tx;
    try {
      tx = req.result.transaction(storeId, "readonly");
    } catch (error) {
      req.result.close();
      return onerror(error);
    }
    tx.oncomplete = () => req.result.close();
    tx.onabort = () => {
      req.result.close();
      onerror(tx.error || new Error("Loading images aborted"));
    };
    const store = tx.objectStore(storeId);

    const keysReq = store.getAllKeys();

    keysReq.onsuccess = () => {
      const keys = keysReq.result;

      keys.forEach((id) => {
        if (id === draftId) return;
        const x = store.get(id);

        x.onsuccess = () => {
          const blob = x.result;
          if (!blob) return;

          const url = URL.createObjectURL(blob);

          onload(id, url);
        };
      });
    };
  };
};

// wait until the database has opened
export const ifReadyDB = (callback, onerror = console.error) => {
  dbReady.then(callback, onerror);
};

export const saveBlobToDB = (blob, ondone, onerror = console.error) => {
  let tx;
  let savedId;
  try {
    if (imageIdError) throw imageIdError;
    savedId = imageId++;
    localStorage.setItem("idb-last-image", imageId);
    tx = db.transaction(storeId, "readwrite");
    tx.objectStore(storeId).put(blob, savedId);
    tx.objectStore(storeId).delete(draftId);
  } catch (error) {
    return onerror(error);
  }
  tx.onabort = () => onerror(tx.error || new Error("Saving image aborted"));

  if (ondone) {
    tx.oncomplete = () => ondone(savedId);
  }
};

export const deleteImageFromDB = (id, ondone, onerror = console.error) => {
  if (!db) return onerror(new Error("DB not ready"));

  let tx;
  try {
    tx = db.transaction(storeId, "readwrite");
    tx.objectStore(storeId).delete(id);
  } catch (error) {
    return onerror(error);
  }
  tx.onabort = () => onerror(tx.error || new Error("Deleting image aborted"));

  if (ondone) {
    tx.oncomplete = () => ondone();
  }
};
