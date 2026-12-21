// init db storage

const storeId = "s";
let db;
let imageId;
let imageIdError;
let dbError;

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

try {
  const req = window.indexedDB.open("db", 1);
  req.onupgradeneeded = () => {
    if (!req.result.objectStoreNames.contains(storeId)) {
      req.result.createObjectStore(storeId);
    }
  };
  req.onsuccess = () => (db = req.result);
  req.onerror = () => {
    dbError = req.error;
    console.error(dbError);
  };
} catch (error) {
  dbError = error;
  console.error(error);
}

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
      return onerror(error);
    }
    tx.onabort = () => onerror(tx.error || new Error("Loading images aborted"));
    const store = tx.objectStore(storeId);

    const keysReq = store.getAllKeys();

    keysReq.onsuccess = () => {
      const keys = keysReq.result;

      keys.forEach((id) => {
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

// wrapper fn that checks db exists
export const ifReadyDB = (callback, onerror = console.error) => {
  if (!db) return onerror(dbError || new Error("DB not ready"));
  callback();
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
  } catch (error) {
    return onerror(error);
  }
  tx.onabort = () => onerror(tx.error || new Error("Saving image aborted"));

  if (ondone) {
    tx.oncomplete = () => ondone(savedId);
  }
};

export const deleteImageFromDB = (id, ondone, onerror = console.error) => {
  if (!db) return onerror(dbError || new Error("DB not ready"));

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
