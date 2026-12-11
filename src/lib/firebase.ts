import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAnalytics, isSupported, type Analytics } from "firebase/analytics";
import { getDatabase, type Database } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyCFfNHV2mn-dbCkGI2NYWxZ8E-S4oa1t2Q",
  authDomain: "utsav-hub-cbda7.firebaseapp.com",
  databaseURL: "https://utsav-hub-cbda7-default-rtdb.firebaseio.com",
  projectId: "utsav-hub-cbda7",
  storageBucket: "utsav-hub-cbda7.firebasestorage.app",
  messagingSenderId: "727491406225",
  appId: "1:727491406225:web:5b361746b00aed25049230",
  measurementId: "G-55MX9BJ82Q",
};

const app: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const db: Database = getDatabase(app);

let analyticsPromise: Promise<Analytics | null> | null = null;

export function getFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === "undefined") {
    return Promise.resolve(null);
  }
  if (!analyticsPromise) {
    analyticsPromise = isSupported()
      .then((supported) => (supported ? getAnalytics(app) : null))
      .catch(() => null);
  }
  return analyticsPromise;
}

export { app };
